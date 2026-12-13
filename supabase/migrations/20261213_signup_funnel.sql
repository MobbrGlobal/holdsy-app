-- 13 Dec 2026: signup funnel + cleaner visitor counts (signup fixes brief, fix 4).
-- No cookies or device storage: steps before an account exists carry a random id that lives only in the open page.
-- UTM source/campaign ride along in the app link (?utm_source=…) and in the new user's sign-up metadata.

create table if not exists public.signup_events (
  id bigserial primary key,
  at timestamptz not null default now(),
  step text not null check (step in ('signup_started','email_entered','company_created','first_crew_added')),
  sid text,
  user_id uuid,
  company_id uuid references public.companies(id) on delete cascade,
  utm_source text,
  utm_campaign text
);
alter table public.signup_events enable row level security;
revoke all on public.signup_events from anon, authenticated;
create unique index if not exists signup_events_sid_step on public.signup_events(step, sid) where sid is not null;
create unique index if not exists signup_events_co_step on public.signup_events(step, company_id) where company_id is not null;
create index if not exists signup_events_at on public.signup_events(at);

-- Called by the app page for the two steps that happen before an account exists.
create or replace function public.track_signup_step(p_step text, p_sid text, p_utm_source text default '', p_utm_campaign text default '')
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_step not in ('signup_started','email_entered') then return; end if;
  if p_sid is null or p_sid !~ '^[A-Za-z0-9-]{8,64}$' then return; end if;
  if (select count(*) from public.signup_events where at > now() - interval '1 day') > 3000 then return; end if;
  insert into public.signup_events(step, sid, user_id, utm_source, utm_campaign)
  values (p_step, p_sid, auth.uid(), nullif(left(lower(coalesce(p_utm_source, '')), 60), ''), nullif(left(lower(coalesce(p_utm_campaign, '')), 80), ''))
  on conflict do nothing;
end $$;
revoke all on function public.track_signup_step(text, text, text, text) from public;
grant execute on function public.track_signup_step(text, text, text, text) to anon, authenticated;

create or replace function public.tg_signup_company() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb;
begin
  select u.raw_user_meta_data into m from auth.users u where u.id = auth.uid();
  insert into public.signup_events(step, user_id, company_id, utm_source, utm_campaign)
  values ('company_created', auth.uid(), new.id, nullif(left(lower(coalesce(m->>'utm_source', '')), 60), ''), nullif(left(lower(coalesce(m->>'utm_campaign', '')), 80), ''))
  on conflict do nothing;
  return new;
exception when others then return new;
end $$;
drop trigger if exists holdsy_signup_company on public.companies;
create trigger holdsy_signup_company after insert on public.companies for each row execute function public.tg_signup_company();

create or replace function public.tg_signup_first_crew() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.signup_events where step = 'first_crew_added' and company_id = new.company_id) then
    insert into public.signup_events(step, user_id, company_id, utm_source, utm_campaign)
    select 'first_crew_added', auth.uid(), new.company_id, e.utm_source, e.utm_campaign
      from (select 1) x left join public.signup_events e on e.step = 'company_created' and e.company_id = new.company_id
    on conflict do nothing;
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists holdsy_signup_first_crew on public.crew;
create trigger holdsy_signup_first_crew after insert on public.crew for each row execute function public.tg_signup_first_crew();

-- admin_traffic: adds UK visitors, an estimate that leaves out likely bots, visits by utm_source, and the signup funnel.
-- Likely bot = one page that day, no referrer, no UTM, and not from the UK (the visitor id resets daily).
create or replace function public.admin_traffic(p_days integer default 30)
returns json language plpgsql stable security definer set search_path = public as $function$
declare d int := greatest(1, least(coalesce(p_days, 30), 400)); since timestamptz; prev timestamptz; r json;
begin
  if not is_platform_admin() then raise exception 'Not allowed'; end if;
  since := date_trunc('day', now()) - make_interval(days => d - 1);
  prev := since - make_interval(days => d);
  with v as (
    select visitor, count(*) n, bool_or(ref_host is not null) has_ref, bool_or(utm_source is not null) has_utm,
           max(country) country, bool_or(path = '/app.html') app
      from page_views where at >= since group by visitor),
  fz as (select step, coalesce(sid, company_id::text) k, utm_source from signup_events where at >= since)
  select json_build_object(
    'days', d,
    'since', since,
    'visitors', (select count(*) from v),
    'views', (select count(*) from page_views where at >= since),
    'prev_visitors', (select count(distinct visitor) from page_views where at >= prev and at < since),
    'prev_views', (select count(*) from page_views where at >= prev and at < since),
    'today_visitors', (select count(distinct visitor) from page_views where at >= date_trunc('day', now())),
    'likely_human', (select count(*) from v where not (n = 1 and not has_ref and not has_utm and coalesce(country, '') <> 'GB')),
    'uk_visitors', (select count(*) from v where country = 'GB'),
    'uk_app_visitors', (select count(*) from v where country = 'GB' and app),
    'series', (select coalesce(json_agg(json_build_object('day', g.day, 'visitors', coalesce(x.v, 0), 'views', coalesce(x.n, 0)) order by g.day), '[]')
               from generate_series(since::date, now()::date, interval '1 day') as g(day)
               left join (select at::date as day, count(distinct visitor) v, count(*) n from page_views where at >= since group by 1) x on x.day = g.day::date),
    'pages', (select coalesce(json_agg(t), '[]') from (select path as k, count(distinct visitor) v, count(*) n from page_views where at >= since group by 1 order by 2 desc, 3 desc limit 10) t),
    'referrers', (select coalesce(json_agg(t), '[]') from (select coalesce(ref_host, 'Direct / none') as k, count(distinct visitor) v from page_views where at >= since group by 1 order by 2 desc limit 10) t),
    'sources', (select coalesce(json_agg(t), '[]') from (select utm_source as k, count(distinct visitor) v from page_views where at >= since and utm_source is not null group by 1 order by 2 desc limit 10) t),
    'campaigns', (select coalesce(json_agg(t), '[]') from (select concat_ws(' / ', utm_source, utm_medium, utm_campaign) as k, count(distinct visitor) v from page_views where at >= since and utm_source is not null group by 1 order by 2 desc limit 10) t),
    'countries', (select coalesce(json_agg(t), '[]') from (select coalesce(country, '??') as k, count(distinct visitor) v from page_views where at >= since group by 1 order by 2 desc limit 8) t),
    'devices', (select coalesce(json_agg(t), '[]') from (select coalesce(device, 'Unknown') as k, count(distinct visitor) v from page_views where at >= since group by 1 order by 2 desc) t),
    'app_visitors', (select count(*) from v where app),
    'funnel', json_build_object(
      'signup_started', (select count(distinct k) from fz where step = 'signup_started'),
      'email_entered', (select count(distinct k) from fz where step = 'email_entered'),
      'company_created', (select count(distinct k) from fz where step = 'company_created'),
      'first_crew_added', (select count(distinct k) from fz where step = 'first_crew_added')),
    'funnel_sources', (select coalesce(json_agg(t), '[]') from (select coalesce(utm_source, 'No UTM') as src, count(distinct k) filter (where step = 'signup_started') started,
        count(distinct k) filter (where step = 'company_created') companies from fz group by 1 order by 2 desc limit 10) t),
    'signups', (select count(*) from companies where created_at >= since and coalesce(subscription_status, '') <> 'comped'),
    'trials', (select count(*) from companies where created_at >= since and coalesce(subscription_status, '') <> 'comped'),
    'paying', (select count(*) from companies where subscription_status = 'active'),
    'updates', (select count(*) from marketing_contacts where opted_in and consent_at >= since)
  ) into r;
  return r;
end $function$;
