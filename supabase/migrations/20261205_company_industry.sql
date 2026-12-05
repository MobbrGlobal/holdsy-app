-- Each company has an industry. It decides the role list, wording and starter text in the app (js/industry.js).
-- Every company today is production, so that is the default. New industries need no migration: just a lowercase key.
alter table public.companies
  add column if not exists industry text not null default 'production'
  constraint companies_industry_key check (industry ~ '^[a-z_]{2,30}$');
-- Owners can change it from Settings later (RLS already limits company updates to the company's owner).
grant update (industry) on public.companies to authenticated;
