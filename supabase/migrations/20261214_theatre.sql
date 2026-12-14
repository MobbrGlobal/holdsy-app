-- Theatre: calls (get-in, fit-up, tech, shows, get-out), tour stops, roles booked for chosen calls,
-- dep cover for booked crew, and crew certificates with expiry dates. All additive: TV and film jobs are unchanged.

-- 1. Tour stops (one per venue on a tour)
create table if not exists public.tour_stops (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  venue text not null check (length(trim(venue)) between 1 and 160),
  town text check (town is null or length(town) <= 120),
  start_date date,
  end_date date,
  per_diem numeric check (per_diem is null or (per_diem >= 0 and per_diem <= 100000)),
  digs text check (digs is null or length(digs) <= 1000),
  notes text check (notes is null or length(notes) <= 2000),
  created_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create index if not exists tour_stops_job_idx on public.tour_stops (job_id, start_date);

-- 2. Calls
create table if not exists public.job_calls (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  stop_id uuid references public.tour_stops(id) on delete set null,
  kind text not null default 'other' check (kind in ('get_in','fit_up','focus','rehearsal','tech','dress','preview','press','show','matinee','get_out','travel','other')),
  day date not null,
  start_time time,
  end_time time,
  label text check (label is null or length(label) <= 120),
  notes text check (notes is null or length(notes) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists job_calls_job_idx on public.job_calls (job_id, day, start_time);

-- 3. Roles can be booked for chosen calls. Empty means the whole job, as before.
alter table public.job_roles add column if not exists call_ids uuid[] not null default '{}';

-- 4. Dep cover: someone covers a booked person's call
create table if not exists public.deps (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  ask_id uuid not null references public.asks(id) on delete cascade,
  call_id uuid not null references public.job_calls(id) on delete cascade,
  dep_crew_id uuid references public.crew(id) on delete set null,
  dep_name text check (dep_name is null or length(dep_name) <= 120),
  dep_email text check (dep_email is null or length(dep_email) <= 200),
  note text check (note is null or length(note) <= 1000),
  status text not null default 'requested' check (status in ('requested','approved','declined')),
  requested_by text not null default 'team' check (requested_by in ('team','crew')),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (ask_id, call_id)
);
create index if not exists deps_ask_idx on public.deps (ask_id);

-- 5. Crew certificates
create table if not exists public.crew_certs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  crew_id uuid not null references public.crew(id) on delete cascade,
  kind text not null check (length(trim(kind)) between 1 and 60),
  expires date,
  file_id uuid references public.files(id) on delete set null,
  note text check (note is null or length(note) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists crew_certs_crew_idx on public.crew_certs (crew_id);

-- Keep every row in its parent's company.
create or replace function public.theatre_rows_before() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name in ('job_calls', 'tour_stops') then
    select company_id into new.company_id from public.jobs where id = new.job_id;
    if new.company_id is null then raise exception 'Job not found'; end if;
    if tg_table_name = 'job_calls' and new.stop_id is not null
       and not exists (select 1 from public.tour_stops s where s.id = new.stop_id and s.job_id = new.job_id) then
      raise exception 'That tour stop belongs to another job';
    end if;
  elsif tg_table_name = 'deps' then
    select company_id into new.company_id from public.asks where id = new.ask_id;
    if new.company_id is null then raise exception 'Booking not found'; end if;
    if not exists (select 1 from public.job_calls c join public.asks a on a.job_id = c.job_id where c.id = new.call_id and a.id = new.ask_id) then
      raise exception 'That call is on another job';
    end if;
    if new.dep_crew_id is not null and not exists (select 1 from public.crew where id = new.dep_crew_id and company_id = new.company_id) then
      raise exception 'That person is not on your crew list';
    end if;
    if tg_op = 'UPDATE' and new.status is distinct from old.status then new.decided_at := case when new.status = 'requested' then null else now() end; end if;
  elsif tg_table_name = 'crew_certs' then
    select company_id into new.company_id from public.crew where id = new.crew_id;
    if new.company_id is null then raise exception 'Crew member not found'; end if;
    if new.file_id is not null and not exists (select 1 from public.files where id = new.file_id and company_id = new.company_id) then
      raise exception 'File not found';
    end if;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['tour_stops','job_calls','deps','crew_certs'] loop
    execute format('drop trigger if exists %1$s_before on public.%1$s', t);
    execute format('create trigger %1$s_before before insert or update on public.%1$s for each row execute function public.theatre_rows_before()', t);
    execute format('alter table public.%1$s enable row level security', t);
    execute format('drop policy if exists %1$s_all on public.%1$s', t);
    execute format('create policy %1$s_all on public.%1$s for all using (public.is_member(company_id)) with check (public.is_member(company_id))', t);
    execute format('drop policy if exists %1$s_active_ins on public.%1$s', t);
    execute format('create policy %1$s_active_ins on public.%1$s as restrictive for insert with check (public.company_active(company_id))', t);
    execute format('drop policy if exists %1$s_active_upd on public.%1$s', t);
    execute format('create policy %1$s_active_upd on public.%1$s as restrictive for update using (public.company_active(company_id))', t);
    execute format('revoke all on public.%1$s from anon', t);
    execute format('grant select, insert, update, delete on public.%1$s to authenticated', t);
  end loop;
end $$;

-- A role's call_ids must be calls on the same job.
create or replace function public.job_roles_calls_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(array_length(new.call_ids, 1), 0) > 0 then
    if array_length(new.call_ids, 1) > 400 then raise exception 'Too many calls on one role'; end if;
    if exists (select 1 from unnest(new.call_ids) x where not exists (select 1 from public.job_calls c where c.id = x and c.job_id = new.job_id)) then
      raise exception 'Those calls belong to another job';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists job_roles_calls_check on public.job_roles;
create trigger job_roles_calls_check before insert or update of call_ids on public.job_roles for each row execute function public.job_roles_calls_check();

-- When a call is deleted, take it off any role.
create or replace function public.job_calls_after_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.job_roles set call_ids = array_remove(call_ids, old.id) where job_id = old.job_id and old.id = any(call_ids);
  return old;
end $$;
drop trigger if exists job_calls_after_delete on public.job_calls;
create trigger job_calls_after_delete after delete on public.job_calls for each row execute function public.job_calls_after_delete();

-- The calls a role covers, for emails and the crew's reply page.
create or replace function public.role_calls_json(p_role uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'day', c.day, 'start', to_char(c.start_time, 'HH24:MI'), 'end', to_char(c.end_time, 'HH24:MI'), 'label', c.label, 'venue', s.venue) order by c.day, c.start_time nulls first), '[]'::jsonb)
  from public.job_roles r
  join public.job_calls c on c.id = any(r.call_ids)
  left join public.tour_stops s on s.id = c.stop_id
  where r.id = p_role;
$$;
revoke all on function public.role_calls_json(uuid) from public, anon, authenticated;

-- Emails: add the calls (empty list for TV and film jobs, so those emails don't change).
create or replace function public.ask_email_data(p_ask uuid)
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object(
    'token', a.token,
    'avail_token', c.avail_token,
    'form_done', exists (select 1 from public.start_forms f where f.crew_id = c.id and f.submitted_at is not null),
    'urgent', r.urgent,
    'crew_name', c.name,
    'company_name', co.name,
    'company_logo', co.logo_url,
    'currency', co.currency,
    'reply_to', coalesce(co.reply_to_email,
                 (select m.email from public.company_members m where m.company_id = co.id and m.role = 'owner' order by m.created_at limit 1)),
    'job_title', j.title,
    'location', j.location,
    'start_date', j.start_date,
    'end_date', j.end_date,
    'job_notes', j.notes,
    'role_title', r.title,
    'day_rate', coalesce(a.agreed_rate, r.day_rate),
    'reply_note', a.reply_note,
    'counter_rate', a.counter_rate,
    'industry', co.industry,
    'calls', public.role_calls_json(r.id)
  )
  from public.asks a
  join public.crew c on c.id = a.crew_id
  join public.job_roles r on r.id = a.role_id
  join public.jobs j on j.id = a.job_id
  join public.companies co on co.id = a.company_id
  where a.id = p_ask;
$function$;

create or replace function public.get_ask_public(p_token uuid)
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object(
    'status', a.status,
    'crew_name', c.name,
    'company_name', co.name,
    'company_logo', co.logo_url,
    'currency', co.currency,
    'job_title', j.title,
    'location', j.location,
    'start_date', j.start_date,
    'end_date', j.end_date,
    'job_notes', j.notes,
    'job_status', j.status,
    'role_title', r.title,
    'day_rate', coalesce(a.agreed_rate, r.day_rate),
    'role_status', r.status,
    'industry', co.industry,
    'calls', public.role_calls_json(r.id),
    'deps', case when a.status = 'confirmed' then coalesce((select jsonb_agg(jsonb_build_object('call_id', d.call_id, 'status', d.status, 'name', coalesce(dc.name, d.dep_name))) from public.deps d left join public.crew dc on dc.id = d.dep_crew_id where d.ask_id = a.id), '[]'::jsonb) else '[]'::jsonb end)
  from public.asks a
  join public.crew c on c.id = a.crew_id
  join public.job_roles r on r.id = a.role_id
  join public.jobs j on j.id = a.job_id
  join public.companies co on co.id = a.company_id
  where a.token = p_token and a.status <> 'queued';
$function$;

-- Crew ask for a dep from their booking link. The team approves it in the app.
create or replace function public.request_dep_public(p_token uuid, p_call uuid, p_name text, p_email text, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.asks%rowtype; r public.job_roles%rowtype; j public.jobs%rowtype; k public.job_calls%rowtype; crew_name text; dep uuid; nm text; em text;
begin
  select * into a from public.asks where token = p_token;
  if not found or a.status <> 'confirmed' then return jsonb_build_object('result', 'not_booked'); end if;
  select * into r from public.job_roles where id = a.role_id;
  select * into j from public.jobs where id = a.job_id;
  select * into k from public.job_calls where id = p_call and job_id = a.job_id;
  if not found then return jsonb_build_object('result', 'no_call'); end if;
  if coalesce(array_length(r.call_ids, 1), 0) > 0 and not (p_call = any(r.call_ids)) then return jsonb_build_object('result', 'no_call'); end if;
  if k.day < current_date then return jsonb_build_object('result', 'past'); end if;
  nm := nullif(left(trim(coalesce(p_name, '')), 120), '');
  em := nullif(lower(left(trim(coalesce(p_email, '')), 200)), '');
  if nm is null then return jsonb_build_object('result', 'need_name'); end if;
  if em is not null and em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('result', 'bad_email'); end if;
  if exists (select 1 from public.deps where ask_id = a.id and call_id = p_call and status <> 'declined') then return jsonb_build_object('result', 'already'); end if;
  if em is not null then select id into dep from public.crew where company_id = a.company_id and lower(email) = em limit 1; end if;
  delete from public.deps where ask_id = a.id and call_id = p_call and status = 'declined';
  insert into public.deps (company_id, ask_id, call_id, dep_crew_id, dep_name, dep_email, note, requested_by)
  values (a.company_id, a.id, p_call, dep, nm, em, nullif(left(trim(coalesce(p_note, '')), 1000), ''), 'crew');
  select name into crew_name from public.crew where id = a.crew_id;
  insert into public.activity (company_id, job_id, message)
  values (a.company_id, a.job_id, crew_name || ' asked for ' || nm || ' to dep their ' || replace(k.kind, '_', '-') || ' call on ' || to_char(k.day, 'Dy DD Mon'));
  perform public.notify_team(a.company_id, 'dep_request', jsonb_build_object('company_name', (select name from public.companies where id = a.company_id), 'crew_name', crew_name, 'dep_name', nm, 'job_title', j.title, 'job_id', j.id, 'role_title', r.title, 'call_kind', k.kind, 'call_day', k.day, 'call_start', to_char(k.start_time, 'HH24:MI'), 'note', p_note));
  return jsonb_build_object('result', 'ok');
end $$;
revoke all on function public.request_dep_public(uuid, uuid, text, text, text) from public;
grant execute on function public.request_dep_public(uuid, uuid, text, text, text) to anon, authenticated;

-- The team approves or turns down a dep. Approving tells the booked person and, if they have an email, the dep.
create or replace function public.decide_dep(p_dep uuid, p_ok boolean)
returns void language plpgsql security definer set search_path = public as $$
declare d public.deps%rowtype; a public.asks%rowtype; k public.job_calls%rowtype; j public.jobs%rowtype; r public.job_roles%rowtype; reg public.crew%rowtype; co public.companies%rowtype; dep_name text; dep_email text; base jsonb;
begin
  select * into d from public.deps where id = p_dep;
  if not found or not public.is_member(d.company_id) then raise exception 'Dep not found'; end if;
  update public.deps set status = case when p_ok then 'approved' else 'declined' end where id = p_dep;
  select * into a from public.asks where id = d.ask_id;
  select * into k from public.job_calls where id = d.call_id;
  select * into j from public.jobs where id = a.job_id;
  select * into r from public.job_roles where id = a.role_id;
  select * into reg from public.crew where id = a.crew_id;
  select * into co from public.companies where id = a.company_id;
  select coalesce(c.name, d.dep_name), coalesce(c.email, d.dep_email) into dep_name, dep_email from (select 1) x left join public.crew c on c.id = d.dep_crew_id;
  base := jsonb_build_object('company_name', co.name, 'reply_to', co.reply_to_email, 'job_title', j.title, 'role_title', r.title, 'location', coalesce((select s.venue from public.tour_stops s where s.id = k.stop_id), j.location), 'call_kind', k.kind, 'call_day', k.day, 'call_start', to_char(k.start_time, 'HH24:MI'), 'call_end', to_char(k.end_time, 'HH24:MI'), 'crew_name', reg.name, 'dep_name', dep_name, 'ok', p_ok);
  insert into public.activity (company_id, job_id, message)
  values (a.company_id, a.job_id, coalesce(dep_name, 'Dep') || (case when p_ok then ' approved to dep for ' else ' turned down as dep for ' end) || reg.name || ', ' || to_char(k.day, 'Dy DD Mon'));
  if reg.email is not null then
    insert into public.outbox (company_id, kind, to_email, to_name, data) values (a.company_id, 'dep_decided', reg.email, reg.name, base);
  end if;
  if p_ok and dep_email is not null then
    insert into public.outbox (company_id, kind, to_email, to_name, data) values (a.company_id, 'dep_booked', dep_email, dep_name, base);
  end if;
end $$;
revoke all on function public.decide_dep(uuid, boolean) from public, anon;
grant execute on function public.decide_dep(uuid, boolean) to authenticated;
