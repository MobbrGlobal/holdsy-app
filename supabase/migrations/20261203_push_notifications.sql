-- Push notifications for the team (PWA). 3 Dec 2026.
-- Applied to the live database 3 Dec 2026 with Kieran's OK.
-- The trigger is wrapped so a push problem can never stop the booking engine.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.push_config (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_key text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) < 1000),
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;

create table if not exists public.push_queue (
  id bigserial primary key,
  company_id uuid references public.companies(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade, -- set = only this person (test pings)
  job_id uuid,
  message text not null,
  test boolean not null default false,
  status text not null default 'queued' check (status in ('queued','sending','done')),
  locked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists push_queue_open on public.push_queue(status, created_at) where status <> 'done';
alter table public.push_queue enable row level security;
revoke all on public.push_queue from anon, authenticated;

-- Only things that need the team's attention, and that the team didn't just do themselves.
create or replace function public.push_worthy(m text) returns boolean language sql immutable as $$
  select m ~* '(said yes to .* and is booked|replied maybe|can''t do |is fully booked|has run out|^Heads up:| applied for |^New enquiry|forwarding confirmation| signed "|has a question about "| (sent|updated) their invoice|filled in their start form|confirmed they''ve got the call sheet|(accepted|declined) quote|has expired|expires on)'
$$;

create or replace function public.push_kick() returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(url := 'https://hiudnsbslwwesqlpmqhy.supabase.co/functions/v1/holdsy-push',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 20000);
exception when others then null; -- cron picks it up within a minute
end $$;
revoke all on function public.push_kick() from public, anon, authenticated;

create or replace function public.activity_push() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.company_id is not null and public.push_worthy(new.message)
     and exists (select 1 from public.company_members m join public.push_subscriptions s on s.user_id = m.user_id where m.company_id = new.company_id) then
    insert into public.push_queue(company_id, job_id, message) values (new.company_id, new.job_id, left(new.message, 300));
    perform public.push_kick();
  end if;
  return new;
exception when others then
  return new; -- a notification problem must never stop the booking engine
end $$;
revoke all on function public.activity_push() from public, anon, authenticated;
drop trigger if exists activity_push on public.activity;
create trigger activity_push after insert on public.activity for each row execute function public.activity_push();

-- Called by the app (signed-in team members).
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_ua text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
  insert into public.push_subscriptions(user_id, endpoint, p256dh, auth, user_agent) values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_ua, 300));
  delete from public.push_subscriptions where user_id = auth.uid() and id not in (select id from public.push_subscriptions where user_id = auth.uid() order by created_at desc limit 10);
end $$;

create or replace function public.push_unsubscribe(p_endpoint text) returns void language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

create or replace function public.push_test() returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not exists (select 1 from public.push_subscriptions where user_id = auth.uid()) then raise exception 'Turn on notifications first'; end if;
  if exists (select 1 from public.push_queue where user_id = auth.uid() and test and created_at > now() - interval '20 seconds') then return 'wait'; end if;
  insert into public.push_queue(user_id, message, test) values (auth.uid(), 'You''ll get a ping here when crew reply, sign, send invoices or a list runs out.', true);
  perform public.push_kick();
  return 'sent';
end $$;

revoke all on function public.push_subscribe(text, text, text, text), public.push_unsubscribe(text), public.push_test() from public, anon;
grant execute on function public.push_subscribe(text, text, text, text), public.push_unsubscribe(text), public.push_test() to authenticated;

-- Called only by the holdsy-push edge function (service role).
create or replace function public.push_get_keys() returns jsonb language sql security definer set search_path = private as $$
  select jsonb_build_object('public_key', public_key, 'private_key', private_key) from private.push_config where id = 1
$$;
create or replace function public.push_set_keys(p_public text, p_private text) returns void language sql security definer set search_path = private as $$
  insert into private.push_config(id, public_key, private_key) values (1, p_public, p_private) on conflict (id) do nothing
$$;
create or replace function public.push_claim(p_limit int default 50) returns jsonb language plpgsql security definer set search_path = public as $$
declare out jsonb;
begin
  delete from public.push_queue where status = 'done' and created_at < now() - interval '7 days';
  with c as (
    select id from public.push_queue
     where status = 'queued' or (status = 'sending' and locked_at < now() - interval '5 minutes')
     order by created_at limit p_limit for update skip locked
  ), u as (
    update public.push_queue q set status = 'sending', locked_at = now() from c where q.id = c.id returning q.*
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'job_id', u.job_id, 'message', u.message, 'test', u.test, 'created_at', u.created_at,
    'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
               from public.push_subscriptions s
              where (u.user_id is not null and s.user_id = u.user_id)
                 or (u.user_id is null and s.user_id in (select m.user_id from public.company_members m where m.company_id = u.company_id))))), '[]'::jsonb)
    into out from u;
  return out;
end $$;
create or replace function public.push_done(p_id bigint) returns void language sql security definer set search_path = public as $$
  update public.push_queue set status = 'done' where id = p_id
$$;
create or replace function public.push_drop(p_endpoint text) returns void language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = p_endpoint
$$;
revoke all on function public.push_get_keys(), public.push_set_keys(text, text), public.push_claim(int), public.push_done(bigint), public.push_drop(text), public.push_worthy(text) from public, anon, authenticated;
grant execute on function public.push_get_keys(), public.push_set_keys(text, text), public.push_claim(int), public.push_done(bigint), public.push_drop(text) to service_role;

-- Safety net: if a poke was missed, send within a minute. Only calls the function when something is waiting.
select cron.unschedule('holdsy-push') where exists (select 1 from cron.job where jobname = 'holdsy-push');
select cron.schedule('holdsy-push', '* * * * *', $c$
  select public.push_kick() where exists (select 1 from public.push_queue where status <> 'done' and created_at > now() - interval '1 day')
$c$);
alter function public.push_worthy(text) set search_path = pg_catalog;
