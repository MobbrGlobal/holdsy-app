-- Right to work checks, kept in one place. 14 Dec 2026, approved by Kieran.
-- Since 1 Oct 2026 UK right to work checks also cover individual subcontractors (freelance crew).
-- Holdsy does not check documents itself. It runs the process and keeps the record:
--   * crew give a share code (encrypted) or document on their start form
--   * the team records each check: how, when, by whom, result, permission end date, evidence file
--   * checks are never edited; a mistake is voided (kept, with who/when) and a new check recorded
--   * evidence and check records are deleted 2 years after the crew member's last job (Home Office retention),
--     by the holdsy-retention edge function (storage files can only be deleted through the Storage API)

create table if not exists public.rtw_checks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  crew_id uuid not null references public.crew(id) on delete cascade,
  method text not null check (method in ('online', 'manual', 'idsp')),
  checked_on date not null,
  result text not null check (result in ('unlimited', 'time_limited', 'no_right')),
  permission_expiry date,
  evidence_file uuid references public.files(id) on delete set null,
  checked_by text,
  checked_by_user uuid,
  notes text,
  void_at timestamptz,
  void_by text,
  created_at timestamptz not null default clock_timestamp(), -- clock time so two checks in one transaction still order
  constraint rtw_expiry_needed check (result <> 'time_limited' or permission_expiry is not null)
);
create index if not exists rtw_checks_crew on public.rtw_checks(crew_id, created_at desc);
create index if not exists rtw_checks_company on public.rtw_checks(company_id);
alter table public.rtw_checks enable row level security;
drop policy if exists rtw_checks_select on public.rtw_checks;
create policy rtw_checks_select on public.rtw_checks for select to authenticated using (public.is_member(company_id));
revoke all on public.rtw_checks from anon, authenticated;
grant select on public.rtw_checks to authenticated;

-- Share code, encrypted with the same Vault key as bank/NI details. Never sent to the browser except by rtw_share_code().
alter table public.start_forms add column if not exists rtw_code bytea;

-- Company switch: warn about unchecked crew on upcoming jobs (on by default; UK companies only in the app).
alter table public.companies add column if not exists rtw_warnings boolean not null default true;
grant update (rtw_warnings) on public.companies to authenticated;

/* ---------- crew link ---------- */
create or replace function public.startform_rtw_code(p_token uuid, p_code text)
 returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare c public.crew%rowtype; v text;
begin
  select * into c from public.crew where avail_token = p_token;
  if not found then return jsonb_build_object('ok', false); end if;
  v := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if v = '' then return jsonb_build_object('ok', true, 'unchanged', true); end if;
  if v !~ '^[A-Z0-9]{9}$' then raise exception 'A share code is 9 letters and numbers, like W12 3AB 45C'; end if;
  insert into public.start_forms(crew_id, company_id) values (c.id, c.company_id) on conflict (crew_id) do nothing;
  update public.start_forms set rtw_code = private.sf_enc(jsonb_build_object('share_code', v, 'given_at', now())), updated_at = now() where crew_id = c.id;
  insert into public.activity(company_id, message) values (c.company_id, format('%s added a right to work share code', c.name));
  return jsonb_build_object('ok', true, 'last3', right(v, 3));
end $$;
revoke all on function public.startform_rtw_code(uuid, text) from public;
grant execute on function public.startform_rtw_code(uuid, text) to anon, authenticated;

create or replace function public.startform_rtw_get(p_token uuid)
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare c public.crew%rowtype; f public.start_forms%rowtype; s jsonb;
begin
  select * into c from public.crew where avail_token = p_token;
  if not found then return jsonb_build_object('ok', false); end if;
  select * into f from public.start_forms where crew_id = c.id;
  s := private.sf_dec(f.rtw_code);
  return jsonb_build_object('ok', true, 'has_code', s ? 'share_code', 'code_last3', right(s->>'share_code', 3), 'given_at', s->>'given_at');
end $$;
revoke all on function public.startform_rtw_get(uuid) from public;
grant execute on function public.startform_rtw_get(uuid) to anon, authenticated;

/* ---------- team ---------- */
-- Share code + date of birth, for the Home Office online check. Team members of the crew member's own company only.
create or replace function public.rtw_share_code(p_crew uuid)
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare f public.start_forms%rowtype; s jsonb;
begin
  select * into f from public.start_forms where crew_id = p_crew;
  if not found or auth.uid() is null or not public.is_member(f.company_id) then raise exception 'Not allowed'; end if;
  s := private.sf_dec(f.rtw_code);
  return jsonb_build_object('share_code', s->>'share_code', 'given_at', s->>'given_at', 'dob', f.data->>'dob');
end $$;
revoke all on function public.rtw_share_code(uuid) from public, anon;
grant execute on function public.rtw_share_code(uuid) to authenticated;

-- Keep start_forms in step with the latest live check (so expiry reminders and older screens keep working).
create or replace function private.rtw_sync(p_crew uuid) returns void language plpgsql security definer set search_path = '' as $$
declare k public.rtw_checks%rowtype;
begin
  select * into k from public.rtw_checks where crew_id = p_crew and void_at is null order by checked_on desc, created_at desc limit 1;
  if not found or k.result = 'no_right' then
    update public.start_forms set rtw_checked_by = null, rtw_checked_at = null where crew_id = p_crew;
  else
    update public.start_forms set rtw_checked_by = k.checked_by, rtw_checked_at = k.created_at,
      rtw_expiry = case when k.result = 'time_limited' then k.permission_expiry else null end,
      rtw_notice = case when rtw_expiry is distinct from (case when k.result = 'time_limited' then k.permission_expiry end) then null else rtw_notice end
    where crew_id = p_crew;
  end if;
end $$;
revoke all on function private.rtw_sync(uuid) from public, anon, authenticated;

create or replace function public.rtw_record_check(p_crew uuid, p_method text, p_checked_on date, p_result text,
  p_expiry date, p_file uuid, p_notes text, p_confirm boolean)
 returns uuid language plpgsql security definer set search_path to 'public' as $$
declare c public.crew%rowtype; nm text; nid uuid;
begin
  select * into c from public.crew where id = p_crew;
  if not found or auth.uid() is null or not public.is_member(c.company_id) then raise exception 'Not found'; end if;
  if not public.company_active(c.company_id) then raise exception 'Your plan has ended. Restart it to record checks.'; end if;
  if not coalesce(p_confirm, false) then raise exception 'Please tick to confirm how you checked'; end if;
  if p_method not in ('online', 'manual', 'idsp') then raise exception 'Pick how you checked'; end if;
  if p_result not in ('unlimited', 'time_limited', 'no_right') then raise exception 'Pick the result'; end if;
  if p_checked_on is null or p_checked_on > current_date then raise exception 'The check date can''t be in the future'; end if;
  if p_checked_on < current_date - 3650 then raise exception 'That check date looks wrong'; end if;
  if p_result = 'time_limited' and (p_expiry is null or p_expiry < p_checked_on) then raise exception 'Add the date their permission ends'; end if;
  if p_result <> 'no_right' and p_file is null then raise exception 'Add the evidence: the online check result, or a copy of the document you saw'; end if;
  if p_file is not null and not exists (select 1 from public.files where id = p_file and company_id = c.company_id and (crew_id = c.id or crew_id is null)) then
    raise exception 'That file isn''t one of this crew member''s files';
  end if;
  if p_file is not null then update public.files set crew_id = c.id, kind = 'rtw' where id = p_file and kind <> 'rtw'; end if;
  select coalesce(m.name, m.email) into nm from public.company_members m where m.company_id = c.company_id and m.user_id = auth.uid();
  insert into public.start_forms(crew_id, company_id) values (c.id, c.company_id) on conflict (crew_id) do nothing;
  insert into public.rtw_checks(company_id, crew_id, method, checked_on, result, permission_expiry, evidence_file, checked_by, checked_by_user, notes)
    values (c.company_id, c.id, p_method, p_checked_on, p_result, case when p_result = 'time_limited' then p_expiry end, p_file, nm, auth.uid(), left(nullif(trim(p_notes), ''), 1000))
    returning id into nid;
  perform private.rtw_sync(c.id);
  insert into public.activity(company_id, message) values (c.company_id, case p_result
    when 'no_right' then format('%s: right to work check found NO right to work. Don''t let them start work.', c.name)
    when 'time_limited' then format('%s''s right to work checked by %s (until %s)', c.name, coalesce(nm, 'your team'), to_char(p_expiry, 'FMDD Mon YYYY'))
    else format('%s''s right to work checked by %s', c.name, coalesce(nm, 'your team')) end);
  return nid;
end $$;
revoke all on function public.rtw_record_check(uuid, text, date, text, date, uuid, text, boolean) from public, anon;
grant execute on function public.rtw_record_check(uuid, text, date, text, date, uuid, text, boolean) to authenticated;

-- A check recorded by mistake is voided, never deleted, so the record stays honest.
create or replace function public.rtw_void_check(p_id uuid)
 returns void language plpgsql security definer set search_path to 'public' as $$
declare k public.rtw_checks%rowtype; nm text; cn text;
begin
  select * into k from public.rtw_checks where id = p_id for update;
  if not found or auth.uid() is null or not public.is_member(k.company_id) then raise exception 'Not found'; end if;
  if k.void_at is not null then return; end if;
  select coalesce(m.name, m.email) into nm from public.company_members m where m.company_id = k.company_id and m.user_id = auth.uid();
  update public.rtw_checks set void_at = now(), void_by = coalesce(nm, 'your team') where id = p_id;
  perform private.rtw_sync(k.crew_id);
  select name into cn from public.crew where id = k.crew_id;
  insert into public.activity(company_id, message) values (k.company_id, format('A right to work check for %s was marked as a mistake by %s', cn, coalesce(nm, 'your team')));
end $$;
revoke all on function public.rtw_void_check(uuid) from public, anon;
grant execute on function public.rtw_void_check(uuid) to authenticated;

/* ---------- retention: 2 years after the last job ---------- */
-- Crew whose right to work records are due for deletion, with the storage paths to remove first.
create or replace function public.rtw_retention_due(p_limit int default 50)
 returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('crew_id', x.crew_id, 'paths', x.paths)), '[]'::jsonb) from (
    select c.id crew_id,
      coalesce((select jsonb_agg(f.path) from public.files f where f.crew_id = c.id and f.kind = 'rtw' and f.bucket = 'docs'), '[]'::jsonb) paths
    from public.crew c
    where (exists (select 1 from public.rtw_checks k where k.crew_id = c.id)
           or exists (select 1 from public.files f where f.crew_id = c.id and f.kind = 'rtw')
           or exists (select 1 from public.start_forms s where s.crew_id = c.id and (s.rtw_code is not null or s.rtw_file is not null)))
      and greatest(
        (select max(coalesce(j.end_date, j.start_date)) from public.asks a join public.jobs j on j.id = a.job_id
          where a.crew_id = c.id and a.status = 'confirmed' and j.status <> 'cancelled'),
        (select max(k.checked_on) from public.rtw_checks k where k.crew_id = c.id),
        (select max(f.created_at)::date from public.files f where f.crew_id = c.id and f.kind = 'rtw'),
        (select s.updated_at::date from public.start_forms s where s.crew_id = c.id and s.rtw_code is not null)
      ) < (current_date - interval '2 years')::date
    limit greatest(1, least(p_limit, 200))) x
$$;
revoke all on function public.rtw_retention_due(int) from public, anon, authenticated;
grant execute on function public.rtw_retention_due(int) to service_role;

-- Called after the storage files are gone: removes the records.
create or replace function public.rtw_retention_purge(p_crew uuid)
 returns void language plpgsql security definer set search_path to 'public' as $$
declare c public.crew%rowtype;
begin
  select * into c from public.crew where id = p_crew;
  if not found then return; end if;
  update public.start_forms set rtw_file = null, rtw_code = null, rtw_type = null, rtw_expiry = null, rtw_notice = null,
    rtw_checked_by = null, rtw_checked_at = null where crew_id = p_crew;
  delete from public.rtw_checks where crew_id = p_crew;
  delete from public.files where crew_id = p_crew and kind = 'rtw';
  insert into public.activity(company_id, message) values (c.company_id,
    format('%s''s right to work records were deleted (2 years after their last job, as the Home Office rules allow)', c.name));
end $$;
revoke all on function public.rtw_retention_purge(uuid) from public, anon, authenticated;
grant execute on function public.rtw_retention_purge(uuid) to service_role;

create or replace function public.rtw_retention_kick() returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(url := 'https://hiudnsbslwwesqlpmqhy.supabase.co/functions/v1/holdsy-retention',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 30000);
end $$;
revoke all on function public.rtw_retention_kick() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from cron.job where jobname = 'holdsy-rtw-retention') then perform cron.unschedule('holdsy-rtw-retention'); end if;
  perform cron.schedule('holdsy-rtw-retention', '23 3 * * *', $c$select public.rtw_retention_kick() where public.rtw_retention_due(1) <> '[]'::jsonb$c$);
end $$;
