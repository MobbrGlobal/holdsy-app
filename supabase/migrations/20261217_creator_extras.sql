-- Creator extras (17 Dec 2026): usage rights and exclusivity end dates on brand deals, results per published
-- piece (for the campaign report brands ask for), and creator dates in the private calendar feed.

alter table public.campaigns add column if not exists usage_terms text check (usage_terms is null or length(usage_terms) <= 2000);
alter table public.campaigns add column if not exists usage_until date;
alter table public.campaigns add column if not exists exclusivity_until date;

alter table public.content_items add column if not exists views integer check (views is null or views >= 0);
alter table public.content_items add column if not exists likes integer check (likes is null or likes >= 0);
alter table public.content_items add column if not exists comments integer check (comments is null or comments >= 0);
alter table public.content_items add column if not exists shares integer check (shares is null or shares >= 0);
alter table public.content_items add column if not exists saves integer check (saves is null or saves >= 0);

-- Extra all-day events for the company calendar feed (/cal/c/<token>.ics): publishing, edit and approval
-- deadlines, campaign deadlines, follow-ups, usage and exclusivity end dates, meetings and reminders.
-- Same private token as cal_company; returns only dates and titles. Undone items from 60 days back.
create or replace function public.cal_company_extra(p_token uuid) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with co as (select id from public.companies where cal_token = p_token),
  ev as (
    select 'pub-' || i.id as uid, i.publish_on as d, 'Publish: ' || i.title as t, i.channel as x from public.content_items i join co on co.id = i.company_id where i.publish_on is not null
    union all select 'edit-' || i.id, i.edit_due, 'Edit due: ' || i.title, null from public.content_items i join co on co.id = i.company_id where i.edit_due is not null and i.stage not in ('approved','scheduled','published')
    union all select 'appr-' || i.id, i.approval_due, 'Client approval: ' || i.title, null from public.content_items i join co on co.id = i.company_id where i.approval_due is not null and i.stage not in ('approved','scheduled','published')
    union all select 'camp-' || c.id, c.end_date, 'Campaign deadline: ' || c.title, null from public.campaigns c join co on co.id = c.company_id where c.end_date is not null and c.stage not in ('lost')
    union all select 'fup-' || c.id, c.follow_up_on, 'Follow up: ' || coalesce(c.brand_name, c.title), null from public.campaigns c join co on co.id = c.company_id where c.follow_up_on is not null and c.stage not in ('paid','lost')
    union all select 'use-' || c.id, c.usage_until, 'Usage rights end: ' || c.title, null from public.campaigns c join co on co.id = c.company_id where c.usage_until is not null
    union all select 'exc-' || c.id, c.exclusivity_until, 'Exclusivity ends: ' || c.title, null from public.campaigns c join co on co.id = c.company_id where c.exclusivity_until is not null
    union all select 'rem-' || r.id, r.on_date, r.title || coalesce(' ' || to_char(r.at_time, 'HH24:MI'), ''), null from public.reminders r join co on co.id = r.company_id where not r.done
  )
  select coalesce(jsonb_agg(jsonb_build_object('uid', uid, 'date', d, 'title', t, 'channel', x) order by d), '[]'::jsonb)
  from ev where d >= current_date - 60 and d <= current_date + 400;
$$;
revoke all on function public.cal_company_extra(uuid) from public;
grant execute on function public.cal_company_extra(uuid) to anon, authenticated;
