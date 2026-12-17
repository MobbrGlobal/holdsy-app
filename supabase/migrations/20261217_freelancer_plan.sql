-- Freelancer plan (17 Dec 2026, Kieran): £19/month (£190/year), $24/$240, €22/€220.
-- For freelancers and content creators: the client side (enquiries, quotes, pipeline, client invoices, portal,
-- post sign-off), shot lists, call sheets and the job task bar, with up to 5 crew of their own. One login.
-- Same change: the client side is now on every plan (Solo PM too). Urgent call-outs stay on Production and Studio.
-- Run after 20261217_job_tasks.sql (task_builtin gets the freelance starter list).

alter table public.companies drop constraint if exists companies_plan_check;
alter table public.companies add constraint companies_plan_check check (plan in ('freelancer', 'solo', 'production', 'studio'));

create or replace function public.plan_seats(p_plan text) returns integer language sql immutable set search_path to 'public'
as $$ select case p_plan when 'freelancer' then 1 when 'solo' then 1 when 'production' then 5 else null end $$;

-- Most crew a plan can keep on file (null = no limit)
create or replace function public.plan_crew_cap(p_plan text) returns integer language sql immutable set search_path to 'public'
as $$ select case p_plan when 'freelancer' then 5 else null end $$;

-- The client side (enquiry to paid) on every plan. RLS on clients, quotes, client invoices and post uses this.
create or replace function public.has_business_tools(p_company uuid) returns boolean language sql stable security definer set search_path to 'public'
as $$ select exists (select 1 from public.companies where id = p_company and plan in ('freelancer', 'solo', 'production', 'studio')) $$;

-- Urgent call-outs: Production and Studio only (urgent_callout used has_business_tools before)
create or replace function public.can_urgent_callout(p_company uuid) returns boolean language sql stable security definer set search_path to 'public'
as $$ select exists (select 1 from public.companies where id = p_company and plan in ('production', 'studio')) $$;
revoke all on function public.can_urgent_callout(uuid) from public, anon;
grant execute on function public.can_urgent_callout(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.urgent_callout(p_role uuid, p_crew uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.job_roles%rowtype; j public.jobs%rowtype; booked int; mx int; cid uuid; a public.asks%rowtype; n int := 0;
begin
  select * into r from public.job_roles where id = p_role for update;
  if not found or not public.is_member(r.company_id) then raise exception 'Not found'; end if;
  if not public.company_active(r.company_id) then raise exception 'Your Holdsy trial has ended. Choose a plan in Settings to keep going'; end if;
  if not public.can_urgent_callout(r.company_id) then raise exception 'Urgent call-outs are on the Production and Studio plans'; end if;
  if coalesce(array_length(p_crew, 1), 0) = 0 then raise exception 'Pick at least one person'; end if;
  if array_length(p_crew, 1) > 30 then raise exception 'Pick up to 30 people'; end if;
  select * into j from public.jobs where id = r.job_id;
  if j.status in ('done','cancelled') then raise exception 'This job has finished'; end if;
  select count(*) into booked from public.asks where role_id = r.id and status = 'confirmed';
  if booked >= r.positions then raise exception 'This role is already full'; end if;
  update public.job_roles set urgent = true where id = r.id;
  if j.status = 'draft' then update public.jobs set status = 'live' where id = j.id; end if;
  select coalesce(max(rank), 0) into mx from public.asks where role_id = r.id;
  foreach cid in array p_crew loop
    if not exists (select 1 from public.crew where id = cid and company_id = r.company_id) then continue; end if;
    if public.crew_booked_elsewhere(cid, r.job_id) is not null or public.crew_unavailable_for(cid, r.job_id) is not null then continue; end if;
    select * into a from public.asks where role_id = r.id and crew_id = cid for update;
    if not found then
      mx := mx + 1;
      insert into public.asks(role_id, crew_id, rank) values (r.id, cid, mx) returning * into a;
    end if;
    if a.status in ('queued','no_reply','released') then
      update public.asks set status = 'asked', asked_at = now(), chased_at = null where id = a.id;
      insert into public.outbox(company_id, kind, to_email, to_name, data)
        select a.company_id, 'ask', c.email, c.name, public.ask_email_data(a.id) from public.crew c where c.id = cid;
      n := n + 1;
    end if;
  end loop;
  insert into public.activity(company_id, job_id, message)
    values (r.company_id, r.job_id, format('Urgent call-out for %s: asked %s %s at once. First yes gets it', r.title, n, case when n = 1 then 'person' else 'people' end));
  return n;
end $function$;

-- Crew limit on Freelancer: a 6th crew member can't be added (imports included)
create or replace function public.crew_cap_check() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare cap int; n int;
begin
  select public.plan_crew_cap(c.plan) into cap from public.companies c where c.id = new.company_id;
  if cap is null then return new; end if;
  perform 1 from public.companies where id = new.company_id for update; -- one add at a time per company
  select count(*) into n from public.crew where company_id = new.company_id;
  if n >= cap then
    raise exception 'The Freelancer plan has room for % crew. Switch to Solo PM in Settings for unlimited crew.', cap;
  end if;
  return new;
end $$;
drop trigger if exists crew_cap_check on public.crew;
create trigger crew_cap_check before insert on public.crew for each row execute function public.crew_cap_check();

CREATE OR REPLACE FUNCTION public.create_company(p_name text, p_my_name text, p_currency text DEFAULT 'GBP'::text, p_timezone text DEFAULT 'Europe/London'::text, p_plan text DEFAULT 'production'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare cid uuid; uemail text;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  p_plan := coalesce(p_plan, 'production');
  if p_plan not in ('freelancer','solo','production','studio') then raise exception 'Unknown plan'; end if;
  if p_plan = 'studio' and not public.is_platform_admin() then
    raise exception 'Studio is set up with our team. Pick Production company to start, and we''ll move you over.';
  end if;
  if (select count(*) from public.company_members where user_id = auth.uid() and role = 'owner') >= 3 then
    raise exception 'You already own 3 companies';
  end if;
  select email into uemail from auth.users where id = auth.uid();
  insert into public.companies(name, currency, timezone, reply_to_email, plan)
    values (trim(p_name), coalesce(p_currency,'GBP'), coalesce(p_timezone,'Europe/London'), uemail, p_plan)
    returning id into cid;
  insert into public.company_members(company_id, user_id, role, name, email)
    values (cid, auth.uid(), 'owner', nullif(trim(p_my_name),''), uemail);
  return cid;
end $function$;

-- Switch plan during the trial: Freelancer, Solo PM or Production. Freelancer needs 5 crew or fewer.
create or replace function public.set_plan(p_company uuid, p_plan text) returns text language plpgsql security definer set search_path to 'public' as $$
declare c public.companies%rowtype; members int; crew_n int;
begin
  if not public.is_owner(p_company) then raise exception 'Only the account owner can change the plan'; end if;
  select * into c from public.companies where id = p_company for update;
  if p_plan not in ('freelancer', 'solo', 'production') then raise exception 'Studio is set up with our team. Email hello@holdsy.app'; end if;
  if c.subscription_status <> 'trialing' then raise exception 'Plan changes after the trial happen through billing'; end if;
  select count(*) into members from public.company_members where company_id = p_company;
  if public.plan_seats(p_plan) is not null and members > public.plan_seats(p_plan) then
    raise exception '% is for one person. Remove the other % team member(s) first.', case p_plan when 'freelancer' then 'Freelancer' else 'Solo PM' end, members - 1;
  end if;
  select count(*) into crew_n from public.crew where company_id = p_company;
  if public.plan_crew_cap(p_plan) is not null and crew_n > public.plan_crew_cap(p_plan) then
    raise exception 'Freelancer has room for % crew and you have %. Remove some crew first, or keep your current plan.', public.plan_crew_cap(p_plan), crew_n;
  end if;
  update public.companies set plan = p_plan where id = p_company;
  if public.plan_seats(p_plan) = 1 then
    delete from public.invites where company_id = p_company and accepted_at is null;
  end if;
  return p_plan;
end $$;

CREATE OR REPLACE FUNCTION public.billing_apply(p_customer text, p_company uuid, p_subscription text, p_status text, p_plan text, p_interval text, p_period_end timestamp with time zone, p_cancel_at_end boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.companies%rowtype; st text;
begin
  select * into c from public.companies where (p_company is not null and id = p_company) or (p_customer is not null and stripe_customer_id = p_customer) order by (id = p_company) desc nulls last limit 1 for update;
  -- A company that has been deleted (e.g. a test account) can still get Stripe events; ignore them rather than make Stripe retry.
  if not found then return; end if;
  if c.subscription_status = 'comped' then return; end if;
  st := case p_status when 'active' then 'active' when 'trialing' then 'trialing' when 'past_due' then 'past_due' when 'unpaid' then 'past_due'
                      when 'canceled' then 'cancelled' when 'incomplete_expired' then 'cancelled' else c.subscription_status end;
  update public.companies set stripe_customer_id = coalesce(p_customer, stripe_customer_id), stripe_subscription_id = coalesce(p_subscription, stripe_subscription_id),
    subscription_status = st, plan = case when p_plan in ('freelancer','solo','production','studio') then p_plan else plan end,
    billing_interval = coalesce(p_interval, billing_interval), current_period_end = coalesce(p_period_end, current_period_end),
    cancel_at_period_end = coalesce(p_cancel_at_end, false),
    trial_ends_at = case when p_status = 'trialing' and p_period_end is not null then p_period_end else trial_ends_at end
  where id = c.id;
  if st is distinct from c.subscription_status then
    insert into public.activity(company_id, message) values (c.id, case st when 'active' then 'Your Holdsy subscription is active. Thank you!' when 'past_due' then 'Your last Holdsy payment didn''t go through. Update your card in Settings'
      when 'cancelled' then 'Your Holdsy subscription has been cancelled' when 'trialing' then 'Your Holdsy plan starts when your free trial ends' else 'Billing updated' end);
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.trial_nudges()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int := 0; end_on boolean;
begin
  select coalesce((select enabled from private.flags where key = 'trial_end_emails'), false) into end_on;
  with due as (
    select c.id, c.name, c.plan, c.trial_ends_at, c.currency, c.price_founding,
      (c.stripe_subscription_id is not null) as has_card,
      case
        when c.created_at <= now() - interval '20 hours' and c.created_at > now() - interval '3 days' then 'trial_d1'
        when c.created_at <= now() - interval '68 hours' and c.created_at > now() - interval '6 days' then 'trial_d3'
        when c.cancel_at_period_end then null
        when end_on and c.trial_ends_at <= now() + interval '4 days 12 hours' and c.trial_ends_at > now() + interval '2 days' then 'trial_d10'
        when end_on and c.trial_ends_at <= now() + interval '1 day 12 hours' and c.trial_ends_at > now() then 'trial_d13'
        when end_on and c.stripe_subscription_id is null and c.trial_ends_at <= now() - interval '20 hours' and c.trial_ends_at > now() - interval '3 days' then 'trial_over'
      end as kind
    from public.companies c
    where c.subscription_status = 'trialing' and not c.tips_off
  ), fresh as (
    insert into public.trial_emails(company_id, kind)
    select id, kind from due where kind is not null
    on conflict do nothing
    returning company_id, kind
  ), stats as (
    select f.company_id, f.kind, d.name, d.plan, d.trial_ends_at, d.currency, d.price_founding, d.has_card,
      (select count(*) from public.crew x where x.company_id = f.company_id) crew_n,
      (select count(*) from public.jobs x where x.company_id = f.company_id) jobs_n,
      (select count(*) from public.asks x where x.company_id = f.company_id and x.status <> 'queued') asks_n,
      (select count(*) from public.asks x where x.company_id = f.company_id and x.status = 'confirmed') booked_n
    from fresh f join due d on d.id = f.company_id
  )
  insert into public.tips_outbox(company_id, kind, to_email, to_name, data)
  select s.company_id, s.kind, m.email, m.name, jsonb_build_object(
      'company_name', s.name, 'owner_name', m.name, 'plan', s.plan,
      'crew_n', s.crew_n, 'jobs_n', s.jobs_n, 'asks_n', s.asks_n, 'booked_n', s.booked_n,
      'me_in_crew', exists (select 1 from public.crew x where x.company_id = s.company_id and lower(x.email) = lower(m.email)),
      'days_left', greatest(0, ceil(extract(epoch from (s.trial_ends_at - now())) / 86400))::int,
      'trial_ends_at', s.trial_ends_at, 'founding', s.price_founding, 'has_card', s.has_card,
      'price', (case coalesce(s.currency, 'GBP') when 'USD' then '$' when 'EUR' then '€' else '£' end) ||
        (case when s.plan = 'freelancer' then (case s.currency when 'USD' then 24 when 'EUR' then 22 else 19 end)
              when s.plan = 'solo' then (case s.currency when 'USD' then 59 when 'EUR' then 55 else 49 end)
              when s.price_founding then (case s.currency when 'USD' then 119 when 'EUR' then 115 else 99 end)
              else (case s.currency when 'USD' then 159 when 'EUR' then 149 else 129 end) end)::text)
  from stats s join public.company_members m on m.company_id = s.company_id and m.role = 'owner' and m.email is not null;
  get diagnostics n = row_count;
  if n > 0 then perform public.tips_kick(); end if;
  return n;
end $function$;

-- Freelance starter tasks for the job task bar
create or replace function public.task_builtin(p_industry text) returns table (stage text, pos int, title text) language sql immutable as $$
  select t.stage, t.pos, t.title from (values
    ('theatre', 'prep', 1, 'Confirm budget and production schedule'), ('theatre', 'prep', 2, 'Book crew for every call'), ('theatre', 'prep', 3, 'Risk assessments done'), ('theatre', 'prep', 4, 'Send the schedule to crew'),
    ('theatre', 'shoot', 1, 'Get-in'), ('theatre', 'shoot', 2, 'Tech rehearsal'), ('theatre', 'shoot', 3, 'Dress rehearsal'),
    ('theatre', 'post', 1, 'Opening / press night'), ('theatre', 'post', 2, 'Show reports going out'), ('theatre', 'post', 3, 'Sick cover sorted'),
    ('theatre', 'wrap', 1, 'Get-out'), ('theatre', 'wrap', 2, 'Return hired kit'), ('theatre', 'wrap', 3, 'Pay crew invoices'), ('theatre', 'wrap', 4, 'Settle with the venue / client'),
    ('freelance', 'prep', 1, 'Brief agreed'), ('freelance', 'prep', 2, 'Quote accepted'), ('freelance', 'prep', 3, 'Deposit received'), ('freelance', 'prep', 4, 'Shot list done'), ('freelance', 'prep', 5, 'Kit booked'), ('freelance', 'prep', 6, 'Locations and permissions sorted'),
    ('freelance', 'shoot', 1, 'Kit checked and batteries charged'), ('freelance', 'shoot', 2, 'Shoot done'), ('freelance', 'shoot', 3, 'Footage backed up'),
    ('freelance', 'post', 1, 'First cut sent'), ('freelance', 'post', 2, 'Client feedback in'), ('freelance', 'post', 3, 'Final delivered'),
    ('freelance', 'wrap', 1, 'Invoice sent'), ('freelance', 'wrap', 2, 'Invoice paid'), ('freelance', 'wrap', 3, 'Footage archived'),
    ('screen', 'prep', 1, 'Confirm brief, dates and budget'), ('screen', 'prep', 2, 'Book crew'), ('screen', 'prep', 3, 'Locations and permits sorted'), ('screen', 'prep', 4, 'Risk assessment done'), ('screen', 'prep', 5, 'Send the call sheet'),
    ('screen', 'shoot', 1, 'Crew call and safety briefing'), ('screen', 'shoot', 2, 'Shot list complete'), ('screen', 'shoot', 3, 'Rushes backed up'),
    ('screen', 'post', 1, 'First cut to client'), ('screen', 'post', 2, 'Client feedback in'), ('screen', 'post', 3, 'Grade and sound mix'), ('screen', 'post', 4, 'Final delivery'),
    ('screen', 'wrap', 1, 'Return hired kit'), ('screen', 'wrap', 2, 'Pay crew invoices'), ('screen', 'wrap', 3, 'Invoice the client')
  ) as t(ind, stage, pos, title)
  where t.ind = case when p_industry in ('theatre', 'freelance') then p_industry else 'screen' end;
$$;

-- Type of job (freelance set-up for now): UGC, studio shoot, photo shoot and so on.
alter table public.jobs add column if not exists kind text check (kind is null or kind ~ '^[a-z_]{1,30}$');

-- Extra starter tasks for each type of job, added after the company's default list. pos starts at 100 so they come last in each stage.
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
    ('corporate', 'prep', 101, 'Interviewees confirmed'), ('corporate', 'prep', 102, 'Questions approved'), ('corporate', 'prep', 103, 'Release forms ready'),
    ('corporate', 'shoot', 101, 'Release forms signed'),
    ('event', 'prep', 101, 'Run of show received'), ('event', 'prep', 102, 'Access passes and parking sorted'), ('event', 'post', 101, 'Same-day highlights sent'),
    ('podcast', 'prep', 101, 'Guests confirmed'), ('podcast', 'prep', 102, 'Studio or room booked'), ('podcast', 'post', 101, 'Episode edited'), ('podcast', 'post', 102, 'Clips for social cut'),
    ('music', 'prep', 101, 'Treatment approved'), ('music', 'prep', 102, 'Artist schedule confirmed'), ('music', 'post', 101, 'Artist and label sign-off'),
    ('brand', 'prep', 101, 'Usage and licence agreed'), ('brand', 'post', 101, 'Cutdowns for social delivered')
  ) as t(kind, stage, pos, title)
  where t.kind = p_kind;
$$;

-- Seed a job's tasks: the company's defaults (or Holdsy's list), plus the extras for its type of job.
create or replace function public.job_tasks_seed(p_job uuid) returns integer language plpgsql security definer set search_path = public as $$
declare j public.jobs%rowtype; n int; m int := 0;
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
  if j.kind is not null then
    insert into public.job_tasks (company_id, job_id, stage, pos, title)
      select j.company_id, j.id, x.stage, x.pos, x.title from public.task_kind_extras(j.kind) x;
    get diagnostics m = row_count;
  end if;
  return n + m;
end $$;
revoke all on function public.job_tasks_seed(uuid) from public;
grant execute on function public.job_tasks_seed(uuid) to authenticated;
