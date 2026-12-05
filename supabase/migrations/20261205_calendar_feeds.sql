-- Private calendar (iCal) feeds served by the Worker at /cal/c/<token>.ics (company) and /cal/k/<token>.ics (one crew member).
-- Applied 5 Dec 2026 as "calendar_feeds"; see the database for the function bodies (cal_company, cal_crew).
alter table public.companies add column if not exists cal_token uuid not null default gen_random_uuid();
alter table public.crew add column if not exists cal_token uuid not null default gen_random_uuid();
create unique index if not exists companies_cal_token_key on public.companies(cal_token);
create unique index if not exists crew_cal_token_key on public.crew(cal_token);
grant update (cal_token) on public.companies to authenticated;
