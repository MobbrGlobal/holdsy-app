-- 8 Dec 2026: the 14-day trial starts with NO card (as promised in outreach emails).
-- 1) company_active(): a trialing company is active until trial_ends_at, card or not.
-- 2) trial_nudges(): no 'trial_card' nudge; d1/d3/d10/d13 for everyone; new 'trial_ended' (no card, up to 3 days after);
--    data gets has_card, and no-card Production trials are quoted the founding price while places are left.
--    Founding places are still only held once a card is added (founding_left() unchanged).
create or replace function public.company_active(p_company uuid)
 returns boolean language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from public.companies c where c.id = p_company and (
    c.subscription_status in ('active','comped')
    or (c.subscription_status = 'trialing' and c.trial_ends_at > now())
    or (c.subscription_status = 'past_due' and coalesce(c.current_period_end, now()) > now() - interval '7 days')
    or (c.subscription_status = 'cancelled' and c.current_period_end > now())))
$function$;

create or replace function public.trial_nudges()
 returns integer language plpgsql security definer set search_path to 'public' as $function$
declare n int := 0; end_on boolean; f_left int;
begin
  select coalesce((select enabled from private.flags where key = 'trial_end_emails'), false) into end_on;
  select public.founding_left() into f_left;
  with due as (
    select c.id, c.name, c.plan, c.trial_ends_at, c.currency,
      (c.stripe_subscription_id is not null) as has_card,
      (case when c.stripe_subscription_id is not null then c.price_founding else c.plan = 'production' and f_left > 0 end) as price_founding,
      case
        when c.created_at <= now() - interval '20 hours' and c.created_at > now() - interval '3 days' then 'trial_d1'
        when c.created_at <= now() - interval '68 hours' and c.created_at > now() - interval '6 days' then 'trial_d3'
        when c.cancel_at_period_end then null
        when end_on and c.trial_ends_at <= now() + interval '4 days 12 hours' and c.trial_ends_at > now() + interval '2 days' then 'trial_d10'
        when end_on and c.trial_ends_at <= now() + interval '1 day 12 hours' and c.trial_ends_at > now() then 'trial_d13'
        when end_on and c.stripe_subscription_id is null and c.trial_ends_at <= now() and c.trial_ends_at > now() - interval '3 days' then 'trial_ended'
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
        (case when s.plan = 'solo' then (case s.currency when 'USD' then 59 when 'EUR' then 55 else 49 end)
              when s.price_founding then (case s.currency when 'USD' then 119 when 'EUR' then 115 else 99 end)
              else (case s.currency when 'USD' then 159 when 'EUR' then 149 else 129 end) end)::text)
  from stats s join public.company_members m on m.company_id = s.company_id and m.role = 'owner' and m.email is not null;
  get diagnostics n = row_count;
  if n > 0 then perform public.tips_kick(); end if;
  return n;
end $function$;
