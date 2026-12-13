-- 13 Dec 2026: let new users in before they confirm their email (signup fixes brief, fix 1).
-- Works whether Supabase's "Confirm email" login requirement is on or off:
--   * on  (today): Supabase sends its own email and users can't sign in until they confirm. Nothing here fires.
--   * off (after Kieran flips it): Supabase marks new users confirmed at once, so Holdsy keeps its own
--     check. A row in email_checks with confirmed_at null = not confirmed yet. No row = fine (everyone
--     who signed up before this change already confirmed through Supabase).
-- Things that email crew (and so need replies to reach a real inbox) are blocked until confirmed.

create table if not exists public.email_checks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now(),
  last_sent_at timestamptz,
  sends int not null default 0,
  confirmed_at timestamptz
);
alter table public.email_checks enable row level security;
revoke all on public.email_checks from anon, authenticated;

-- true when the signed-in user may send things to crew.
create or replace function public.my_email_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.email_checks e where e.user_id = auth.uid() and e.confirmed_at is null);
$$;
revoke all on function public.my_email_ok() from public, anon;
grant execute on function public.my_email_ok() to authenticated;

create or replace function public.require_email_ok() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.my_email_ok() then
    raise exception 'Confirm your email first so crew replies reach you. Use the link we emailed you, or resend it from the banner at the top.';
  end if;
end $$;
revoke all on function public.require_email_ok() from public, anon;
grant execute on function public.require_email_ok() to authenticated;

create or replace function public.queue_email_check(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare e public.email_checks%rowtype; nm text;
begin
  select * into e from public.email_checks where user_id = p_user for update;
  if not found or e.confirmed_at is not null then return; end if;
  select coalesce(u.raw_user_meta_data->>'name', '') into nm from auth.users u where u.id = p_user;
  insert into public.outbox(company_id, kind, to_email, to_name, data)
    values (null, 'verify_email', e.email, nullif(nm, ''), jsonb_build_object('token', e.token, 'name', nm));
  update public.email_checks set last_sent_at = now(), sends = sends + 1 where user_id = p_user;
end $$;
revoke all on function public.queue_email_check(uuid) from public, anon, authenticated;

-- New user who is already marked confirmed at sign-up = Supabase's "Confirm email" is off, so Holdsy checks it.
create or replace function public.tg_new_user_email_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email is not null and new.email_confirmed_at is not null then
    insert into public.email_checks(user_id, email) values (new.id, lower(new.email)) on conflict (user_id) do nothing;
    perform public.queue_email_check(new.id);
  end if;
  return new;
exception when others then
  return new; -- never block a sign-up over this; no row just means no check
end $$;
drop trigger if exists holdsy_email_check on auth.users;
create trigger holdsy_email_check after insert on auth.users for each row execute function public.tg_new_user_email_check();

-- Resend from the banner. 5 a day, one a minute.
create or replace function public.resend_email_check() returns text
language plpgsql security definer set search_path = public as $$
declare e public.email_checks%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into e from public.email_checks where user_id = auth.uid();
  if not found or e.confirmed_at is not null then return 'confirmed'; end if;
  if e.last_sent_at > now() - interval '1 minute' then raise exception 'We''ve just sent it. Give it a minute, and check your junk folder.'; end if;
  if (select count(*) from public.outbox where kind = 'verify_email' and to_email = e.email and created_at > now() - interval '1 day') >= 5 then
    raise exception 'We''ve sent a few already today. Check your junk folder, or email hello@holdsy.app and we''ll sort it.';
  end if;
  perform public.queue_email_check(auth.uid());
  return e.email;
end $$;
revoke all on function public.resend_email_check() from public, anon;
grant execute on function public.resend_email_check() to authenticated;

-- The link in the email. Works signed in or not (the token is the proof).
create or replace function public.confirm_email_check(p_token uuid) returns text
language plpgsql security definer set search_path = public as $$
declare e public.email_checks%rowtype;
begin
  select * into e from public.email_checks where token = p_token for update;
  if not found then return 'unknown'; end if;
  if e.confirmed_at is null then update public.email_checks set confirmed_at = now() where user_id = e.user_id; end if;
  return 'ok';
end $$;
revoke all on function public.confirm_email_check(uuid) from public;
grant execute on function public.confirm_email_check(uuid) to anon, authenticated;

-- Block the senders that email crew until the user has confirmed. Adds one line after each function's begin.
do $$
declare f text; def text; n int;
begin
  foreach f in array array['start_job','send_ask','urgent_callout','send_avail_link','send_start_form','memo_send','callsheet_send','invoice_request'] loop
    for def in select pg_get_functiondef(p.oid) from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = f loop
      if position('require_email_ok' in def) > 0 then continue; end if;
      select count(*) into n from regexp_matches(def, '\n\s*begin\s*\n', 'gi');
      if n <> 1 then raise exception 'Unexpected body in %', f; end if;
      execute regexp_replace(def, '(\n\s*begin\s*\n)', E'\\1  perform public.require_email_ok();\n', 'i');
    end loop;
  end loop;
end $$;
