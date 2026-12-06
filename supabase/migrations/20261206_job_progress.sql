-- Job progress for clients (pre-production, shoot, post) + post-production versions with client sign-off.
alter table public.jobs
  add column if not exists share_progress boolean not null default false,
  add column if not exists share_crew_names boolean not null default false,
  add column if not exists share_shots boolean not null default true,
  add column if not exists post_stage text check (post_stage is null or post_stage in ('ingest','assembly','rough','fine','grade','mix','lock','delivered')),
  add column if not exists post_due date,
  add column if not exists post_note text check (post_note is null or length(post_note) <= 500),
  add column if not exists post_token uuid not null default gen_random_uuid();
create unique index if not exists jobs_post_token_key on public.jobs (post_token);

create table if not exists public.post_versions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  label text not null check (length(trim(label)) between 1 and 80),
  url text not null check (url ~* '^https://[^\s]{4,}$' and length(url) <= 1000),
  note text check (note is null or length(note) <= 1000),
  added_by text check (added_by is null or length(added_by) <= 120),
  status text not null default 'review' check (status in ('review','approved','changes')),
  client_note text check (client_note is null or length(client_note) <= 2000),
  decided_by text check (decided_by is null or length(decided_by) <= 120),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists post_versions_job_idx on public.post_versions (job_id, created_at desc);
create or replace function public.post_versions_before() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.jobs j where j.id = new.job_id and j.company_id = new.company_id) then
    raise exception 'Version must belong to a job in the same company';
  end if;
  return new;
end $$;
drop trigger if exists post_versions_before on public.post_versions;
create trigger post_versions_before before insert or update on public.post_versions for each row execute function public.post_versions_before();
alter table public.post_versions enable row level security;
drop policy if exists post_versions_all on public.post_versions;
create policy post_versions_all on public.post_versions for all using (public.is_member(company_id)) with check (public.is_member(company_id));
drop policy if exists post_versions_active_ins on public.post_versions;
create policy post_versions_active_ins on public.post_versions as restrictive for insert with check (public.company_active(company_id));
drop policy if exists post_versions_active_upd on public.post_versions;
create policy post_versions_active_upd on public.post_versions as restrictive for update using (public.company_active(company_id));
revoke all on public.post_versions from anon;
grant select, insert, update, delete on public.post_versions to authenticated;

-- What a client may see about one job. Never crew contact details, rates or costs.
create or replace function public.job_progress_public(p_job uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare j public.jobs%rowtype; need int; filled int; sheet public.call_sheets%rowtype; st int; sd int; stage text; q record;
begin
  select * into j from public.jobs where id = p_job;
  if not found or not j.share_progress or j.status = 'cancelled' then return null; end if;
  select coalesce(sum(greatest(r.positions, 1)), 0) into need from public.job_roles r where r.job_id = j.id;
  select count(*) into filled from public.asks a where a.job_id = j.id and a.status = 'confirmed';
  select * into sheet from public.call_sheets s where s.job_id = j.id and s.sent_at is not null order by s.sent_at desc limit 1;
  select count(*), count(*) filter (where done) into st, sd from public.shots h where h.job_id = j.id;
  select qq.number, qq.status into q from public.quotes qq where qq.job_id = j.id order by qq.created_at desc limit 1;
  stage := case
    when j.post_stage = 'delivered' then 'delivered'
    when j.post_stage is not null then 'post'
    when j.start_date is not null and current_date > coalesce(j.end_date, j.start_date) then 'wrapped'
    when j.start_date is not null and current_date between j.start_date and coalesce(j.end_date, j.start_date) then 'shooting'
    else 'prep' end;
  return jsonb_build_object('id', j.id, 'title', j.title, 'location', j.location, 'start_date', j.start_date, 'end_date', j.end_date, 'stage', stage,
    'quote', case when q.number is not null then jsonb_build_object('number', q.number, 'status', q.status) end,
    'crew_needed', need, 'crew_filled', filled,
    'crew', (select coalesce(jsonb_agg(jsonb_build_object('role', r.title, 'needed', greatest(r.positions, 1),
        'filled', (select count(*) from public.asks a where a.role_id = r.id and a.status = 'confirmed'),
        'names', case when j.share_crew_names then (select coalesce(jsonb_agg(c.name order by c.name), '[]'::jsonb) from public.asks a join public.crew c on c.id = a.crew_id where a.role_id = r.id and a.status = 'confirmed') end) order by r.created_at), '[]'::jsonb)
      from public.job_roles r where r.job_id = j.id),
    'callsheet_sent', sheet.id is not null, 'callsheet_sent_at', sheet.sent_at,
    'shots_total', st, 'shots_done', sd,
    'shots', case when j.share_shots then (select coalesce(jsonb_agg(jsonb_build_object('shot', h.shot, 'scene', h.scene, 'description', h.description, 'size', h.size, 'lens', h.lens, 'movement', h.movement, 'done', h.done, 'shoot_day', h.shoot_day) order by h.pos, h.created_at), '[]'::jsonb) from public.shots h where h.job_id = j.id) end,
    'post_stage', j.post_stage, 'post_due', j.post_due, 'post_note', j.post_note,
    'versions', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'label', v.label, 'url', v.url, 'note', v.note, 'status', v.status, 'client_note', v.client_note, 'decided_by', v.decided_by, 'decided_at', v.decided_at, 'created_at', v.created_at) order by v.created_at desc), '[]'::jsonb) from public.post_versions v where v.job_id = j.id));
end $$;
revoke all on function public.job_progress_public(uuid) from public, anon, authenticated;

create or replace function public.get_portal(p_token uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cl public.clients%rowtype; co public.companies%rowtype;
begin
  select * into cl from public.clients where portal_token = p_token;
  if not found then return null; end if;
  select * into co from public.companies where id = cl.company_id;
  if co.plan not in ('production','studio') then return null; end if;
  return jsonb_build_object('client_name', cl.name, 'contact_name', cl.contact_name, 'company_name', co.name, 'company_logo', co.logo_url, 'company_email', co.reply_to_email, 'currency', co.currency,
    'quotes', coalesce((select jsonb_agg(jsonb_build_object('token', q.token, 'number', q.number, 'title', q.title, 'status', q.status, 'total', q.total, 'sent_at', q.sent_at, 'valid_until', q.valid_until) order by q.created_at desc)
      from public.quotes q where q.client_id = cl.id and q.status <> 'draft'), '[]'::jsonb),
    'invoices', coalesce((select jsonb_agg(jsonb_build_object('token', i.token, 'number', i.number, 'title', i.title, 'status', i.status, 'total', i.total, 'issue_date', i.issue_date, 'due_date', i.due_date,
        'overdue', (i.due_date is not null and i.due_date < current_date and i.status in ('sent','viewed'))) order by i.created_at desc)
      from public.client_invoices i where i.client_id = cl.id and i.status not in ('draft','void')), '[]'::jsonb),
    'jobs', coalesce((select jsonb_agg(public.job_progress_public(j.id) order by j.start_date desc nulls last)
      from public.jobs j where j.client_id = cl.id and j.share_progress and j.status <> 'cancelled'), '[]'::jsonb));
end $$;

-- Client signs off a version (or asks for changes) from their portal link.
create or replace function public.portal_version_decide(p_token uuid, p_version uuid, p_decision text, p_note text, p_name text) returns jsonb language plpgsql security definer set search_path = public as $$
declare cl public.clients%rowtype; co public.companies%rowtype; v public.post_versions%rowtype; j public.jobs%rowtype; nm text;
begin
  if p_decision not in ('approved','changes') then raise exception 'Pick approve or request changes'; end if;
  select * into cl from public.clients where portal_token = p_token;
  if not found then return jsonb_build_object('ok', false); end if;
  select * into co from public.companies where id = cl.company_id;
  if co.plan not in ('production','studio') then return jsonb_build_object('ok', false); end if;
  select * into v from public.post_versions where id = p_version for update;
  if not found then return jsonb_build_object('ok', false); end if;
  select * into j from public.jobs where id = v.job_id;
  if j.client_id is distinct from cl.id or not j.share_progress then return jsonb_build_object('ok', false); end if;
  if v.status <> 'review' then return jsonb_build_object('ok', false, 'reason', 'already'); end if;
  if p_decision = 'changes' and coalesce(trim(p_note), '') = '' then raise exception 'Say what you would like changed'; end if;
  nm := left(coalesce(nullif(trim(p_name), ''), cl.contact_name, cl.name), 120);
  update public.post_versions set status = p_decision, client_note = left(nullif(trim(p_note), ''), 2000), decided_by = nm, decided_at = now() where id = v.id;
  insert into public.activity(company_id, job_id, message) values (j.company_id, j.id, format('%s %s %s', nm, case when p_decision = 'approved' then 'approved' else 'asked for changes to' end, v.label));
  perform public.notify_team(j.company_id, 'version_decided', jsonb_build_object('job_id', j.id, 'job_title', j.title, 'label', v.label, 'decision', p_decision, 'note', left(nullif(trim(p_note), ''), 2000), 'by', nm, 'client_name', cl.name));
  return jsonb_build_object('ok', true, 'status', p_decision);
end $$;
revoke all on function public.portal_version_decide(uuid, uuid, text, text, text) from public;
grant execute on function public.portal_version_decide(uuid, uuid, text, text, text) to anon, authenticated;

-- Editor link (no login): see the job's post, move the stage on, add versions.
create or replace function public.post_get(p_token uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare j public.jobs%rowtype; co public.companies%rowtype;
begin
  select * into j from public.jobs where post_token = p_token;
  if not found or j.status = 'cancelled' then return jsonb_build_object('ok', false); end if;
  select * into co from public.companies where id = j.company_id;
  if co.plan not in ('production','studio') then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'company', co.name, 'logo', co.logo_url, 'job', j.title, 'start_date', j.start_date, 'end_date', j.end_date,
    'client_sees', j.share_progress and j.client_id is not null, 'post_stage', j.post_stage, 'post_due', j.post_due, 'post_note', j.post_note,
    'versions', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'label', v.label, 'url', v.url, 'note', v.note, 'added_by', v.added_by, 'status', v.status, 'client_note', v.client_note, 'decided_by', v.decided_by, 'decided_at', v.decided_at, 'created_at', v.created_at) order by v.created_at desc), '[]'::jsonb) from public.post_versions v where v.job_id = j.id));
end $$;

create or replace function public.post_update(p_token uuid, p_stage text, p_due date, p_note text) returns jsonb language plpgsql security definer set search_path = public as $$
declare j public.jobs%rowtype; co public.companies%rowtype;
begin
  select * into j from public.jobs where post_token = p_token for update;
  if not found or j.status = 'cancelled' then return jsonb_build_object('ok', false); end if;
  select * into co from public.companies where id = j.company_id;
  if co.plan not in ('production','studio') or not public.company_active(co.id) then return jsonb_build_object('ok', false); end if;
  update public.jobs set post_stage = nullif(p_stage, ''), post_due = p_due, post_note = left(nullif(trim(p_note), ''), 500) where id = j.id;
  if nullif(p_stage, '') is distinct from j.post_stage then
    insert into public.activity(company_id, job_id, message) values (j.company_id, j.id, 'Post moved to ' || coalesce(nullif(p_stage, ''), 'not started') || ' (editor link)');
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.post_add_version(p_token uuid, p_label text, p_url text, p_note text, p_name text) returns jsonb language plpgsql security definer set search_path = public as $$
declare j public.jobs%rowtype; co public.companies%rowtype; cl public.clients%rowtype; vid uuid;
begin
  select * into j from public.jobs where post_token = p_token;
  if not found or j.status = 'cancelled' then return jsonb_build_object('ok', false); end if;
  select * into co from public.companies where id = j.company_id;
  if co.plan not in ('production','studio') or not public.company_active(co.id) then return jsonb_build_object('ok', false); end if;
  if (select count(*) from public.post_versions where job_id = j.id and created_at > now() - interval '1 hour') >= 20 then raise exception 'Too many versions in the last hour. Try again later.'; end if;
  insert into public.post_versions(company_id, job_id, label, url, note, added_by) values (j.company_id, j.id, left(trim(p_label), 80), trim(p_url), left(nullif(trim(p_note), ''), 1000), left(nullif(trim(p_name), ''), 120)) returning id into vid;
  insert into public.activity(company_id, job_id, message) values (j.company_id, j.id, format('%s posted %s for review', coalesce(nullif(trim(p_name), ''), 'The editor'), left(trim(p_label), 80)));
  perform public.notify_team(j.company_id, 'version_posted', jsonb_build_object('job_id', j.id, 'job_title', j.title, 'label', left(trim(p_label), 80), 'by', nullif(trim(p_name), '')));
  if j.share_progress and j.client_id is not null then
    select * into cl from public.clients where id = j.client_id;
    if cl.email is not null then
      insert into public.outbox(company_id, kind, to_email, to_name, data) values (j.company_id, 'version_client', cl.email, coalesce(cl.contact_name, cl.name),
        jsonb_build_object('company_name', co.name, 'reply_to', co.reply_to_email, 'job_title', j.title, 'label', left(trim(p_label), 80), 'note', left(nullif(trim(p_note), ''), 1000), 'portal_token', cl.portal_token, 'contact_name', coalesce(cl.contact_name, cl.name)));
    end if;
  end if;
  return jsonb_build_object('ok', true, 'id', vid);
end $$;
revoke all on function public.post_get(uuid) from public;
revoke all on function public.post_update(uuid, text, date, text) from public;
revoke all on function public.post_add_version(uuid, text, text, text, text) from public;
grant execute on function public.post_get(uuid) to anon, authenticated;
grant execute on function public.post_update(uuid, text, date, text) to anon, authenticated;
grant execute on function public.post_add_version(uuid, text, text, text, text) to anon, authenticated;

-- Members posting a version from the app also email the client (when sharing is on).
create or replace function public.version_share_client(p_version uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare v public.post_versions%rowtype; j public.jobs%rowtype; co public.companies%rowtype; cl public.clients%rowtype;
begin
  select * into v from public.post_versions where id = p_version;
  if not found or not public.is_member(v.company_id) then return jsonb_build_object('ok', false); end if;
  select * into j from public.jobs where id = v.job_id; select * into co from public.companies where id = j.company_id;
  if not j.share_progress or j.client_id is null then return jsonb_build_object('ok', false, 'reason', 'not_shared'); end if;
  select * into cl from public.clients where id = j.client_id;
  if cl.email is null then return jsonb_build_object('ok', false, 'reason', 'no_email'); end if;
  insert into public.outbox(company_id, kind, to_email, to_name, data) values (j.company_id, 'version_client', cl.email, coalesce(cl.contact_name, cl.name),
    jsonb_build_object('company_name', co.name, 'reply_to', co.reply_to_email, 'job_title', j.title, 'label', v.label, 'note', v.note, 'portal_token', cl.portal_token, 'contact_name', coalesce(cl.contact_name, cl.name)));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.version_share_client(uuid) from public, anon;
grant execute on function public.version_share_client(uuid) to authenticated;
