-- Task bar per job: a list of tasks grouped into four stages (prep → shoot → post → wrap).
-- Every new job starts with the company's default tasks (or Holdsy's built-in set, by industry).
-- The team can amend the tasks on any job, and amend the company's defaults for future jobs.

create table if not exists public.job_tasks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  stage text not null default 'prep' check (stage in ('prep', 'shoot', 'post', 'wrap')),
  pos integer not null default 0,
  title text not null check (length(trim(title)) between 1 and 200),
  done boolean not null default false,
  done_at timestamptz,
  done_by text,
  created_at timestamptz not null default now()
);
create index if not exists job_tasks_job_idx on public.job_tasks (job_id, stage, pos);
create index if not exists job_tasks_company_idx on public.job_tasks (company_id);

-- The company's own default list (empty = use Holdsy's built-in list)
create table if not exists public.task_defaults (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  stage text not null default 'prep' check (stage in ('prep', 'shoot', 'post', 'wrap')),
  pos integer not null default 0,
  title text not null check (length(trim(title)) between 1 and 200),
  created_at timestamptz not null default now()
);
create index if not exists task_defaults_company_idx on public.task_defaults (company_id, stage, pos);

create or replace function public.job_tasks_before() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.jobs j where j.id = new.job_id and j.company_id = new.company_id) then
    raise exception 'Task must belong to a job in the same company';
  end if;
  new.title := trim(new.title);
  if new.done and (tg_op = 'INSERT' or not old.done) then
    new.done_at := now();
    new.done_by := coalesce((select m.name from public.company_members m where m.company_id = new.company_id and m.user_id = auth.uid() limit 1), new.done_by);
  elsif not new.done then
    new.done_at := null; new.done_by := null;
  elsif tg_op = 'UPDATE' then
    new.done_at := old.done_at; new.done_by := old.done_by;
  end if;
  return new;
end $$;
drop trigger if exists job_tasks_before on public.job_tasks;
create trigger job_tasks_before before insert or update on public.job_tasks for each row execute function public.job_tasks_before();

-- Built-in starter list, by industry
create or replace function public.task_builtin(p_industry text) returns table (stage text, pos int, title text) language sql immutable as $$
  select t.stage, t.pos, t.title from (values
    ('theatre', 'prep', 1, 'Confirm budget and production schedule'), ('theatre', 'prep', 2, 'Book crew for every call'), ('theatre', 'prep', 3, 'Risk assessments done'), ('theatre', 'prep', 4, 'Send the schedule to crew'),
    ('theatre', 'shoot', 1, 'Get-in'), ('theatre', 'shoot', 2, 'Tech rehearsal'), ('theatre', 'shoot', 3, 'Dress rehearsal'),
    ('theatre', 'post', 1, 'Opening / press night'), ('theatre', 'post', 2, 'Show reports going out'), ('theatre', 'post', 3, 'Sick cover sorted'),
    ('theatre', 'wrap', 1, 'Get-out'), ('theatre', 'wrap', 2, 'Return hired kit'), ('theatre', 'wrap', 3, 'Pay crew invoices'), ('theatre', 'wrap', 4, 'Settle with the venue / client'),
    ('screen', 'prep', 1, 'Confirm brief, dates and budget'), ('screen', 'prep', 2, 'Book crew'), ('screen', 'prep', 3, 'Locations and permits sorted'), ('screen', 'prep', 4, 'Risk assessment done'), ('screen', 'prep', 5, 'Send the call sheet'),
    ('screen', 'shoot', 1, 'Crew call and safety briefing'), ('screen', 'shoot', 2, 'Shot list complete'), ('screen', 'shoot', 3, 'Rushes backed up'),
    ('screen', 'post', 1, 'First cut to client'), ('screen', 'post', 2, 'Client feedback in'), ('screen', 'post', 3, 'Grade and sound mix'), ('screen', 'post', 4, 'Final delivery'),
    ('screen', 'wrap', 1, 'Return hired kit'), ('screen', 'wrap', 2, 'Pay crew invoices'), ('screen', 'wrap', 3, 'Invoice the client')
  ) as t(ind, stage, pos, title)
  where t.ind = case when p_industry = 'theatre' then 'theatre' else 'screen' end;
$$;

-- Copy the defaults onto a job (used for new jobs, and by the "Add the default tasks" button)
create or replace function public.job_tasks_seed(p_job uuid) returns integer language plpgsql security definer set search_path = public as $$
declare j public.jobs%rowtype; n int;
begin
  select * into j from public.jobs where id = p_job;
  if not found then return 0; end if;
  if auth.uid() is not null and not public.is_member(j.company_id) then raise exception 'Not allowed'; end if;
  if exists (select 1 from public.job_tasks where job_id = p_job) then return 0; end if;
  if exists (select 1 from public.task_defaults where company_id = j.company_id) then
    insert into public.job_tasks (company_id, job_id, stage, pos, title)
      select j.company_id, j.id, d.stage, d.pos, d.title from public.task_defaults d where d.company_id = j.company_id;
  else
    insert into public.job_tasks (company_id, job_id, stage, pos, title)
      select j.company_id, j.id, b.stage, b.pos, b.title from public.task_builtin((select c.industry from public.companies c where c.id = j.company_id)) b;
  end if;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.job_tasks_seed(uuid) from public;
grant execute on function public.job_tasks_seed(uuid) to authenticated;

create or replace function public.tg_job_tasks_seed() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.job_tasks_seed(new.id);
  return new;
exception when others then
  return new; -- never block creating a job over tasks
end $$;
drop trigger if exists jobs_seed_tasks on public.jobs;
create trigger jobs_seed_tasks after insert on public.jobs for each row execute function public.tg_job_tasks_seed();

-- Built-in list for the "Edit default tasks" screen when the company hasn't made its own
create or replace function public.task_defaults_builtin() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('stage', b.stage, 'pos', b.pos, 'title', b.title) order by b.stage, b.pos), '[]'::jsonb)
  from public.task_builtin((select c.industry from public.companies c join public.company_members m on m.company_id = c.id where m.user_id = auth.uid() limit 1)) b;
$$;
revoke all on function public.task_defaults_builtin() from public;
grant execute on function public.task_defaults_builtin() to authenticated;

alter table public.job_tasks enable row level security;
drop policy if exists job_tasks_all on public.job_tasks;
create policy job_tasks_all on public.job_tasks for all using (public.is_member(company_id)) with check (public.is_member(company_id));
drop policy if exists job_tasks_active_ins on public.job_tasks;
create policy job_tasks_active_ins on public.job_tasks as restrictive for insert with check (public.company_active(company_id));
drop policy if exists job_tasks_active_upd on public.job_tasks;
create policy job_tasks_active_upd on public.job_tasks as restrictive for update using (public.company_active(company_id));
revoke all on public.job_tasks from anon;
grant select, insert, update, delete on public.job_tasks to authenticated;

alter table public.task_defaults enable row level security;
drop policy if exists task_defaults_all on public.task_defaults;
create policy task_defaults_all on public.task_defaults for all using (public.is_member(company_id)) with check (public.is_member(company_id));
revoke all on public.task_defaults from anon;
grant select, insert, update, delete on public.task_defaults to authenticated;
