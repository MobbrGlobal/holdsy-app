-- Onboarding: trial emails, tips opt-out, and the platform admin overview. 3 Dec 2026.
-- NOTE: trial_nudges below was replaced the same day by 20261203_tips_outbox.sql (writes to tips_outbox, not outbox).
create schema if not exists private;

-- Switches Kieran can flip without a deploy. trial_end_emails stays off until checkout is live,
-- because the day 10 and day 13 emails ask people to pick a plan.
create table if not exists private.flags (key text primary key, enabled boolean not null default false);
insert into private.flags(key, enabled) values ('trial_end_emails', false) on conflict (key) do nothing;

alter table public.companies add column if not exists tips_off boolean not null default false;

create table if not exists public.trial_emails (
  company_id uuid not null references public.companies(id) on delete cascade,
  kind text not null,
  sent_at timestamptz not null default now(),
  primary key (company_id, kind)
);
alter table public.trial_emails enable row level security;
revoke all on public.trial_emails from anon, authenticated;

-- Owner switches trial tips/emails on or off.
create or replace function public.set_tips(p_company uuid, p_off boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner(p_company) then raise exception 'Only the account owner can change this'; end if;
  update public.companies set tips_off = p_off where id = p_company;
end $$;
revoke all on function public.set_tips(uuid, boolean) from public, anon;
grant execute on function public.set_tips(uuid, boolean) to authenticated;

-- Queues the trial emails that are due. Runs daily; each email goes once per company.
create or replace function public.trial_nudges() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; got int; end_on boolean;
begin
  select coalesce((select enabled from private.flags where key = 'trial_end_emails'), false) into end_on;
  with due as (
    select c.id, c.name, c.plan, c.trial_ends_at,
      case
        when c.created_at <= now() - interval '20 hours' and c.created_at > now() - interval '3 days' then 'trial_d1'
        when c.created_at <= now() - interval '68 hours' and c.created_at > now() - interval '6 days' then 'trial_d3'
        when end_on and c.trial_ends_at <= now() + interval '4 days 12 hours' and c.trial_ends_at > now() + interval '2 days' then 'trial_d10'
        when end_on and c.trial_ends_at <= now() + interval '1 day 12 hours' and c.trial_ends_at > now() then 'trial_d13'
      end as kind
    from public.companies c
    where c.subscription_status = 'trialing' and not c.tips_off
  ), fresh as (
    insert into public.trial_emails(company_id, kind)
    select id, kind from due where kind is not null
    on conflict do nothing
    returning company_id, kind
  ), stats as (
    select f.company_id, f.kind, d.name, d.plan, d.trial_ends_at,
      (select count(*) from public.crew x where x.company_id = f.company_id) crew_n,
      (select count(*) from public.jobs x where x.company_id = f.company_id) jobs_n,
      (select count(*) from public.asks x where x.company_id = f.company_id and x.status <> 'queued') asks_n,
      (select count(*) from public.asks x where x.company_id = f.company_id and x.status = 'confirmed') booked_n
    from fresh f join due d on d.id = f.company_id
  )
  insert into public.outbox(company_id, kind, to_email, to_name, data)
  select s.company_id, s.kind, m.email, m.name, jsonb_build_object(
      'company_name', s.name, 'owner_name', m.name, 'plan', s.plan,
      'crew_n', s.crew_n, 'jobs_n', s.jobs_n, 'asks_n', s.asks_n, 'booked_n', s.booked_n,
      'me_in_crew', exists (select 1 from public.crew x where x.company_id = s.company_id and lower(x.email) = lower(m.email)),
      'days_left', greatest(0, ceil(extract(epoch from (s.trial_ends_at - now())) / 86400))::int)
  from stats s join public.company_members m on m.company_id = s.company_id and m.role = 'owner' and m.email is not null;
  get diagnostics got = row_count; n := n + got;
  return n;
end $$;
revoke all on function public.trial_nudges() from public, anon, authenticated;

-- Platform admin: every company, how far they've got, and when they were last active.
create or replace function public.admin_overview() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'Not allowed'; end if;
  return coalesce((select jsonb_agg(row_to_json(t) order by t.created_at desc) from (
    select c.id, c.name, c.plan, c.subscription_status as status, c.trial_ends_at, c.created_at, c.tips_off,
      (select m.name from public.company_members m where m.company_id = c.id and m.role = 'owner' order by m.created_at limit 1) owner_name,
      (select m.email from public.company_members m where m.company_id = c.id and m.role = 'owner' order by m.created_at limit 1) owner_email,
      (select count(*) from public.company_members m where m.company_id = c.id) members,
      (select count(*) from public.crew x where x.company_id = c.id) crew,
      (select count(*) from public.jobs x where x.company_id = c.id) jobs,
      (select count(*) from public.asks x where x.company_id = c.id and x.status <> 'queued') asks_sent,
      (select count(*) from public.asks x where x.company_id = c.id and x.status = 'confirmed') booked,
      (select count(*) from public.invoices x where x.company_id = c.id) invoices,
      (select max(a.created_at) from public.activity a where a.company_id = c.id) last_activity,
      (select coalesce(jsonb_agg(e.kind order by e.sent_at), '[]'::jsonb) from public.trial_emails e where e.company_id = c.id) emails
    from public.companies c) t), '[]'::jsonb);
end $$;
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;

select cron.unschedule('holdsy-trial-nudges') where exists (select 1 from cron.job where jobname = 'holdsy-trial-nudges');
select cron.schedule('holdsy-trial-nudges', '40 9 * * *', 'select public.trial_nudges()');
