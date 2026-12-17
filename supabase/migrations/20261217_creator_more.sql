-- Creator, round 2 (17 Dec 2026): files on shoot documents, a morning email of what's due,
-- a public media kit / rate card, and automatic YouTube stats.

-- 1. Files on shoot checklist items (release forms, contracts). Stored in the private "docs" bucket
--    under the company's folder, opened with short-lived signed links, like crew files.
alter table public.shoot_items add column if not exists file_path text;
alter table public.shoot_items add column if not exists file_name text check (file_name is null or length(file_name) <= 200);
alter table public.shoot_items drop constraint if exists shoot_items_file_path_check;
alter table public.shoot_items add constraint shoot_items_file_path_check
  check (file_path is null or (file_path like company_id::text || '/%' and file_path !~ '\.\.' and length(file_path) <= 200));

-- 2. Morning email for Creator accounts: anything overdue, due today or tomorrow. One email per person, only
--    on days with something in it. Owners can switch it off in Settings.
alter table public.companies add column if not exists creator_digest boolean not null default true;
grant update (creator_digest) on public.companies to authenticated; -- owners only, by the companies_edit policy

create or replace function public.creator_digest_items(p_company uuid) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with t as (select (now() at time zone 'Europe/London')::date as d),
  ev as (
    select j.start_date as d, 'Shoot' as k, j.title as title from public.jobs j, t where j.company_id = p_company and j.start_date between t.d and t.d + 1 and coalesce(j.status, '') <> 'cancelled'
    union all select i.edit_due, 'Edit due', i.title from public.content_items i, t where i.company_id = p_company and i.edit_due between t.d - 7 and t.d + 1 and i.stage in ('idea','planning','ready','filmed','editing','changes')
    union all select i.approval_due, 'Client approval due', i.title from public.content_items i, t where i.company_id = p_company and i.approval_due between t.d - 7 and t.d + 1 and i.stage not in ('approved','scheduled','published')
    union all select i.publish_on, 'Publish', i.title from public.content_items i, t where i.company_id = p_company and i.publish_on between t.d - 7 and t.d + 1 and i.stage <> 'published'
    union all select c.follow_up_on, 'Follow up', coalesce(cl.name, c.brand_name, c.title) from public.campaigns c left join public.clients cl on cl.id = c.client_id, t where c.company_id = p_company and c.follow_up_on between t.d - 7 and t.d + 1 and c.stage not in ('paid','lost')
    union all select c.end_date, 'Campaign deadline', c.title from public.campaigns c, t where c.company_id = p_company and c.end_date between t.d - 7 and t.d + 1 and c.stage not in ('delivered','invoiced','paid','lost')
    union all select c.usage_until, 'Usage rights end', c.title from public.campaigns c, t where c.company_id = p_company and (c.usage_until = t.d or c.usage_until = t.d + 7)
    union all select c.exclusivity_until, 'Exclusivity ends', c.title from public.campaigns c, t where c.company_id = p_company and (c.exclusivity_until = t.d or c.exclusivity_until = t.d + 7)
    union all select r.on_date, case when r.kind = 'meeting' then 'Meeting' else 'Reminder' end || coalesce(' ' || to_char(r.at_time, 'HH24:MI'), ''), r.title from public.reminders r, t where r.company_id = p_company and not r.done and r.on_date between t.d - 7 and t.d + 1
  )
  select coalesce(jsonb_agg(jsonb_build_object('when', case when ev.d < t.d then 'overdue' when ev.d = t.d then 'today' when ev.d = t.d + 1 then 'tomorrow' else 'in a week' end,
    'date', ev.d, 'what', ev.k, 'title', left(ev.title, 160)) order by ev.d, ev.k), '[]'::jsonb)
  from ev, t;
$$;
revoke all on function public.creator_digest_items(uuid) from public, anon, authenticated;

create or replace function public.creator_digest() returns integer
language plpgsql security definer set search_path to 'public' as $$
declare co record; its jsonb; n integer := 0;
begin
  for co in select c.id, c.name from public.companies c where c.industry = 'freelance' and c.creator_digest and public.company_active(c.id) loop
    its := public.creator_digest_items(co.id);
    if jsonb_array_length(its) > 0 then
      perform public.notify_team(co.id, 'creator_digest', jsonb_build_object('company_name', co.name, 'items', its));
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke all on function public.creator_digest() from public, anon, authenticated;
select cron.unschedule('holdsy-creator-digest') where exists (select 1 from cron.job where jobname = 'holdsy-creator-digest');
select cron.schedule('holdsy-creator-digest', '7 7 * * *', 'select public.creator_digest()');

-- 3. Media kit / rate card: one per company, public at holdsy.app/kit/<slug> once published.
create table if not exists public.media_kits (
  company_id uuid primary key references public.companies(id) on delete cascade,
  slug text unique check (slug is null or slug ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
  published boolean not null default false,
  name text check (name is null or length(name) <= 120),
  headline text check (headline is null or length(headline) <= 200),
  bio text check (bio is null or length(bio) <= 3000),
  location text check (location is null or length(location) <= 120),
  niches text check (niches is null or length(niches) <= 300),
  audience text check (audience is null or length(audience) <= 1500),
  photo_url text check (photo_url is null or photo_url ~ '^https://hiudnsbslwwesqlpmqhy\.supabase\.co/storage/v1/object/public/logos/[0-9a-f-]{36}/kit-[0-9a-z]{6,40}\.(png|jpg|webp)$'),
  channels jsonb not null default '[]'::jsonb check (jsonb_typeof(channels) = 'array' and jsonb_array_length(channels) <= 10),
  rates jsonb not null default '[]'::jsonb check (jsonb_typeof(rates) = 'array' and jsonb_array_length(rates) <= 25),
  brands text check (brands is null or length(brands) <= 1500),
  contact_email text check (contact_email is null or contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  show_enquiry boolean not null default true,
  show_results boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.media_kits enable row level security;
drop policy if exists media_kits_all on public.media_kits;
create policy media_kits_all on public.media_kits for all using (public.is_member(company_id)) with check (public.is_member(company_id));
drop policy if exists media_kits_active_ins on public.media_kits;
create policy media_kits_active_ins on public.media_kits as restrictive for insert with check (public.company_active(company_id));
drop policy if exists media_kits_active_upd on public.media_kits;
create policy media_kits_active_upd on public.media_kits as restrictive for update using (public.company_active(company_id));
revoke all on public.media_kits from anon;
grant select, insert, update, delete on public.media_kits to authenticated;

-- Channels and rates must be plain short values, links https only (nothing scriptable reaches the public page).
create or replace function public.media_kit_clean() returns trigger language plpgsql set search_path to 'public' as $$
declare x jsonb;
begin
  for x in select * from jsonb_array_elements(new.channels) loop
    if jsonb_typeof(x) <> 'object' or length(x::text) > 600 then raise exception 'Check your channels'; end if;
    if coalesce(x->>'url', '') <> '' and (x->>'url') !~* '^https://\S+$' then raise exception 'Channel links need to start with https://'; end if;
  end loop;
  for x in select * from jsonb_array_elements(new.rates) loop
    if jsonb_typeof(x) <> 'object' or length(x::text) > 400 then raise exception 'Check your rates'; end if;
  end loop;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists media_kits_clean on public.media_kits;
create trigger media_kits_clean before insert or update on public.media_kits for each row execute function public.media_kit_clean();

-- Kit photos: owners upload to the public logos bucket as <company>/kit-xxxx.png|jpg|webp
drop policy if exists "kit photo owner upload" on storage.objects;
create policy "kit photo owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and name ~ '^[0-9a-f-]{36}/kit-[0-9a-z]{6,40}\.(png|jpg|webp)$' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "kit photo owner delete" on storage.objects;
create policy "kit photo owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and name ~ '^[0-9a-f-]{36}/kit-' and public.is_member(((storage.foldername(name))[1])::uuid));

-- Public read: only a published kit of an active account. Results (if switched on) are totals only.
create or replace function public.media_kit_public(p_slug text) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'name', coalesce(k.name, c.name), 'headline', k.headline, 'bio', k.bio, 'location', k.location, 'niches', k.niches,
    'audience', k.audience, 'photo_url', coalesce(k.photo_url, c.logo_url), 'channels', k.channels, 'rates', k.rates, 'brands', k.brands,
    'contact_email', k.contact_email, 'currency', c.currency, 'brand_color', c.brand_color,
    'enquiry_key', case when k.show_enquiry then c.enquiry_key end,
    'results', case when k.show_results then (select jsonb_build_object(
        'pieces', count(*) filter (where i.stage = 'published'),
        'views', coalesce(sum(i.views) filter (where i.stage = 'published'), 0),
        'likes', coalesce(sum(i.likes) filter (where i.stage = 'published'), 0),
        'brands', (select count(distinct coalesce(x.client_id::text, lower(x.brand_name))) from public.campaigns x where x.company_id = c.id and x.stage in ('delivered','invoiced','paid')))
      from public.content_items i where i.company_id = c.id) end)
  from public.media_kits k join public.companies c on c.id = k.company_id
  where k.slug = lower(p_slug) and k.published and public.company_active(c.id);
$$;
revoke all on function public.media_kit_public(text) from public;
grant execute on function public.media_kit_public(text) to anon, authenticated;

-- 4. Automatic stats (YouTube now; the holdsy-stats function fills these). stats_at = last fetched.
alter table public.content_items add column if not exists stats_at timestamptz;

create or replace function public.stats_kick() returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform net.http_post(url := 'https://hiudnsbslwwesqlpmqhy.supabase.co/functions/v1/holdsy-stats',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := '{"action":"all"}'::jsonb, timeout_milliseconds := 60000);
exception when others then null;
end $$;
revoke all on function public.stats_kick() from public, anon, authenticated;
select cron.unschedule('holdsy-stats') where exists (select 1 from cron.job where jobname = 'holdsy-stats');
select cron.schedule('holdsy-stats', '41 5 * * *', $c$select public.stats_kick() where exists (select 1 from public.content_items where stage = 'published' and published_url ~* 'youtu')$c$);
