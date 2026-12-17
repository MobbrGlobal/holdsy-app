-- Creator workspace (17 Dec 2026, Kieran): the £19 plan becomes "Creator" (internal key stays 'freelancer').
-- Adds brand campaigns, content pieces (the planner board and campaign deliverables), shoot checklists
-- (kit, props, wardrobe, documents), expenses and calendar reminders. Shoots are jobs, so tasks, shot lists,
-- call sheets, collaborators (crew) and client sign-off all carry on working as before.

-- Shoot extras
alter table public.jobs add column if not exists brief text;
alter table public.jobs add column if not exists moodboard text;      -- links, one per line
alter table public.jobs add column if not exists budget numeric(12,2);

-- Brand campaigns / partnerships
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  brand_name text check (brand_name is null or length(brand_name) <= 160),
  title text not null check (length(trim(title)) between 1 and 160),
  stage text not null default 'lead' check (stage in ('lead','contacted','negotiating','agreed','in_progress','delivered','invoiced','paid','lost')),
  fee numeric(12,2),
  brief text,
  negotiation text,
  contract_url text check (contract_url is null or contract_url ~* '^https?://'),
  contract_status text not null default 'none' check (contract_status in ('none','sent','signed')),
  start_date date, end_date date, follow_up_on date,
  notes text,
  pos integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists campaigns_company_idx on public.campaigns (company_id, stage);
alter table public.jobs add column if not exists campaign_id uuid references public.campaigns(id) on delete set null;

-- Content pieces: ideas through to published; a piece with a campaign is one of its deliverables
create table if not exists public.content_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  job_id uuid references public.jobs(id) on delete set null,
  title text not null check (length(trim(title)) between 1 and 200),
  channel text not null default 'instagram' check (channel in ('instagram','tiktok','youtube','facebook','linkedin','podcast','website','other')),
  format text not null default 'reel' check (format ~ '^[a-z_]{1,30}$'),
  stage text not null default 'idea' check (stage in ('idea','planning','ready','filmed','editing','approval','changes','approved','scheduled','published')),
  hook text, script text, caption text, refs text,
  edit_due date, approval_due date, publish_on date,
  published_url text check (published_url is null or published_url ~* '^https?://'),
  approved_at timestamptz, approved_by text, approval_note text,
  pos integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists content_items_company_idx on public.content_items (company_id, stage);
create index if not exists content_items_campaign_idx on public.content_items (campaign_id);

-- Shoot checklists: kit, props, wardrobe, documents (release forms etc.)
create table if not exists public.shoot_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  list text not null check (list in ('kit','props','wardrobe','docs')),
  title text not null check (length(trim(title)) between 1 and 200),
  url text check (url is null or url ~* '^https?://'),
  done boolean not null default false,
  pos integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists shoot_items_job_idx on public.shoot_items (job_id, list, pos);

-- Expenses (for the monthly income and expenses figure, shoot budgets and campaign costs)
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  label text not null check (length(trim(label)) between 1 and 160),
  amount numeric(12,2) not null check (amount >= 0 and amount < 10000000),
  spent_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists expenses_company_idx on public.expenses (company_id, spent_on);

-- Meetings and reminders on the content calendar
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  title text not null check (length(trim(title)) between 1 and 160),
  kind text not null default 'reminder' check (kind in ('meeting','reminder')),
  on_date date not null,
  at_time time,
  notes text,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists reminders_company_idx on public.reminders (company_id, on_date);

-- Everything a row points at must belong to the same company
create or replace function public.creator_same_company() returns trigger language plpgsql security definer set search_path = public as $$
declare j jsonb := to_jsonb(new);
begin
  if j ? 'client_id' and (j->>'client_id') is not null and not exists (select 1 from public.clients where id = (j->>'client_id')::uuid and company_id = new.company_id) then raise exception 'That client belongs to another company'; end if;
  if j ? 'campaign_id' and (j->>'campaign_id') is not null and not exists (select 1 from public.campaigns where id = (j->>'campaign_id')::uuid and company_id = new.company_id) then raise exception 'That campaign belongs to another company'; end if;
  if j ? 'job_id' and (j->>'job_id') is not null and not exists (select 1 from public.jobs where id = (j->>'job_id')::uuid and company_id = new.company_id) then raise exception 'That shoot belongs to another company'; end if;
  return new;
end $$;
-- jobs.campaign_id too (jobs has company_id)
create or replace function public.jobs_campaign_check() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.campaign_id is not null and not exists (select 1 from public.campaigns where id = new.campaign_id and company_id = new.company_id) then
    raise exception 'That campaign belongs to another company';
  end if;
  return new;
end $$;
drop trigger if exists jobs_campaign_check on public.jobs;
create trigger jobs_campaign_check before insert or update of campaign_id on public.jobs for each row execute function public.jobs_campaign_check();

do $$
declare t text;
begin
  foreach t in array array['campaigns','content_items','shoot_items','expenses','reminders'] loop
    execute format('drop trigger if exists %I_same_company on public.%I', t, t);
    execute format('create trigger %I_same_company before insert or update on public.%I for each row execute function public.creator_same_company()', t, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I_all on public.%I', t, t);
    execute format('create policy %I_all on public.%I for all using (public.is_member(company_id)) with check (public.is_member(company_id))', t, t);
    execute format('drop policy if exists %I_active_ins on public.%I', t, t);
    execute format('create policy %I_active_ins on public.%I as restrictive for insert with check (public.company_active(company_id))', t, t);
    execute format('drop policy if exists %I_active_upd on public.%I', t, t);
    execute format('create policy %I_active_upd on public.%I as restrictive for update using (public.company_active(company_id))', t, t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Shoot templates: extra starter tasks for the new creator shoot types
create or replace function public.task_kind_extras(p_kind text) returns table (stage text, pos int, title text) language sql immutable as $$
  select t.stage, t.pos, t.title from (values
    ('ugc', 'prep', 101, 'Product received'), ('ugc', 'prep', 102, 'Brief, hooks and script approved'), ('ugc', 'prep', 103, 'Usage rights and licence term agreed'), ('ugc', 'prep', 104, 'Paid ads / whitelisting access agreed'),
    ('ugc', 'post', 101, 'Raw files, captions and hooks delivered'), ('ugc', 'wrap', 101, 'Product returned or kept (as agreed)'),
    ('studio', 'prep', 101, 'Studio booked (date, hours, hire fee)'), ('studio', 'prep', 102, 'Studio kit and backdrops confirmed'), ('studio', 'prep', 103, 'Studio access and parking sent to crew'),
    ('studio', 'wrap', 101, 'Studio hire paid'), ('studio', 'wrap', 102, 'Studio left as found'),
    ('photo', 'prep', 101, 'Moodboard approved'), ('photo', 'prep', 102, 'Props and styling sorted'),
    ('photo', 'post', 101, 'Selects sent to client'), ('photo', 'post', 102, 'Retouching done'), ('photo', 'post', 103, 'Final images delivered'),
    ('product', 'prep', 101, 'Products received'), ('product', 'prep', 102, 'Shot list per product agreed'),
    ('product', 'post', 101, 'Retouching done'), ('product', 'post', 102, 'Images delivered in every size needed'), ('product', 'wrap', 101, 'Products returned'),
    ('social', 'prep', 101, 'Formats and aspect ratios agreed'), ('social', 'prep', 102, 'Content plan approved'),
    ('social', 'post', 101, 'Captions and subtitles done'), ('social', 'post', 102, 'Cutdowns delivered'),
    ('reel', 'prep', 101, 'Hook and trending audio picked'), ('reel', 'prep', 102, 'Script or beat sheet done'), ('reel', 'post', 101, 'Edited in 9:16 with captions'), ('reel', 'post', 102, 'Cover image chosen'), ('reel', 'wrap', 101, 'Posted and link saved'),
    ('tiktok', 'prep', 101, 'Hook and sound picked'), ('tiktok', 'prep', 102, 'Script or beat sheet done'), ('tiktok', 'post', 101, 'Edited in 9:16 with captions'), ('tiktok', 'wrap', 101, 'Posted and link saved'),
    ('youtube', 'prep', 101, 'Title and thumbnail idea'), ('youtube', 'prep', 102, 'Script or outline done'), ('youtube', 'prep', 103, 'Sponsor segment agreed'), ('youtube', 'post', 101, 'Thumbnail made'), ('youtube', 'post', 102, 'Description, chapters and links written'), ('youtube', 'wrap', 101, 'Published and link saved'),
    ('corporate', 'prep', 101, 'Interviewees confirmed'), ('corporate', 'prep', 102, 'Questions approved'), ('corporate', 'prep', 103, 'Release forms ready'),
    ('corporate', 'shoot', 101, 'Release forms signed'),
    ('event', 'prep', 101, 'Run of show received'), ('event', 'prep', 102, 'Access passes and parking sorted'), ('event', 'post', 101, 'Same-day highlights sent'),
    ('podcast', 'prep', 101, 'Guests confirmed'), ('podcast', 'prep', 102, 'Studio or room booked'), ('podcast', 'post', 101, 'Episode edited'), ('podcast', 'post', 102, 'Clips for social cut'), ('podcast', 'wrap', 101, 'Episode published and link saved'),
    ('music', 'prep', 101, 'Treatment approved'), ('music', 'prep', 102, 'Artist schedule confirmed'), ('music', 'post', 101, 'Artist and label sign-off'),
    ('brand', 'prep', 101, 'Usage and licence agreed'), ('brand', 'prep', 102, 'Contract signed'), ('brand', 'post', 101, 'Cutdowns for social delivered'), ('brand', 'wrap', 101, 'Campaign results sent to the brand')
  ) as t(kind, stage, pos, title)
  where t.kind = p_kind;
$$;

-- Messages say Creator from now on (plan key unchanged)
create or replace function public.crew_cap_check() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare cap int; n int;
begin
  select public.plan_crew_cap(c.plan) into cap from public.companies c where c.id = new.company_id;
  if cap is null then return new; end if;
  perform 1 from public.companies where id = new.company_id for update; -- one add at a time per company
  select count(*) into n from public.crew where company_id = new.company_id;
  if n >= cap then
    raise exception 'The Creator plan has room for % collaborators. Switch to Solo PM in Settings for unlimited crew.', cap;
  end if;
  return new;
end $$;

create or replace function public.set_plan(p_company uuid, p_plan text) returns text language plpgsql security definer set search_path to 'public' as $$
declare c public.companies%rowtype; members int; crew_n int;
begin
  if not public.is_owner(p_company) then raise exception 'Only the account owner can change the plan'; end if;
  select * into c from public.companies where id = p_company for update;
  if p_plan not in ('freelancer', 'solo', 'production') then raise exception 'Studio is set up with our team. Email hello@holdsy.app'; end if;
  if c.subscription_status <> 'trialing' then raise exception 'Plan changes after the trial happen through billing'; end if;
  select count(*) into members from public.company_members where company_id = p_company;
  if public.plan_seats(p_plan) is not null and members > public.plan_seats(p_plan) then
    raise exception '% is for one person. Remove the other % team member(s) first.', case p_plan when 'freelancer' then 'Creator' else 'Solo PM' end, members - 1;
  end if;
  select count(*) into crew_n from public.crew where company_id = p_company;
  if public.plan_crew_cap(p_plan) is not null and crew_n > public.plan_crew_cap(p_plan) then
    raise exception 'Creator has room for % collaborators and you have %. Remove some crew first, or keep your current plan.', public.plan_crew_cap(p_plan), crew_n;
  end if;
  update public.companies set plan = p_plan where id = p_company;
  if public.plan_seats(p_plan) = 1 then
    delete from public.invites where company_id = p_company and accepted_at is null;
  end if;
  return p_plan;
end $$;
