-- Job journey: enquiry → quote → job → client invoice → paid, joined up.
-- 1) Jobs know their client. 2) Client invoices (sent through the client portal). 3) Payment details on the company.

-- 1. jobs.client_id
alter table public.jobs add column if not exists client_id uuid references public.clients(id) on delete set null;
create index if not exists jobs_client_idx on public.jobs(client_id);
grant insert (client_id), update (client_id) on public.jobs to authenticated;

create or replace function public.jobs_client_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.client_id is not null and not exists (select 1 from public.clients where id = new.client_id and company_id = new.company_id) then
    raise exception 'That client belongs to another company';
  end if;
  return new;
end $$;
drop trigger if exists jobs_client_check on public.jobs;
create trigger jobs_client_check before insert or update of client_id on public.jobs for each row execute function public.jobs_client_check();

-- 2. client invoices
create table if not exists public.client_invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete set null,
  quote_id uuid references public.quotes(id) on delete set null,
  number integer,
  title text not null check (length(trim(title)) between 1 and 200),
  items jsonb not null default '[]',
  vat_rate numeric not null default 20 check (vat_rate >= 0 and vat_rate <= 100),
  subtotal numeric not null default 0,
  vat numeric not null default 0,
  total numeric not null default 0,
  issue_date date not null default current_date,
  due_date date,
  terms text check (terms is null or length(terms) <= 4000),
  status text not null default 'draft' check (status in ('draft','sent','viewed','paid','void')),
  token uuid not null unique default gen_random_uuid(),
  sent_at timestamptz, viewed_at timestamptz, paid_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists client_invoices_company_idx on public.client_invoices(company_id);
create index if not exists client_invoices_client_idx on public.client_invoices(client_id);
create index if not exists client_invoices_job_idx on public.client_invoices(job_id);

create or replace function public.client_invoices_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare it jsonb; sub numeric := 0; q numeric; r numeric;
begin
  select company_id into new.company_id from public.clients where id = new.client_id;
  if new.company_id is null then raise exception 'Client not found'; end if;
  if new.job_id is not null and not exists (select 1 from public.jobs where id = new.job_id and company_id = new.company_id) then raise exception 'Job not found'; end if;
  if new.quote_id is not null and not exists (select 1 from public.quotes where id = new.quote_id and company_id = new.company_id) then raise exception 'Quote not found'; end if;
  if jsonb_typeof(new.items) <> 'array' then new.items := '[]'; end if;
  if jsonb_array_length(new.items) > 100 then raise exception 'Too many lines on one invoice'; end if;
  for it in select * from jsonb_array_elements(new.items) loop
    q := coalesce(nullif(it->>'qty','')::numeric, 0); r := coalesce(nullif(it->>'rate','')::numeric, 0);
    if q < 0 or r < 0 or q > 100000 or r > 10000000 then raise exception 'Check the quantities and rates'; end if;
    sub := sub + q * r;
  end loop;
  new.subtotal := round(sub, 2); new.vat := round(sub * new.vat_rate / 100, 2); new.total := new.subtotal + new.vat;
  if tg_op = 'INSERT' and new.number is null then
    perform pg_advisory_xact_lock(hashtext('client_invoices:' || new.company_id::text));
    select coalesce(max(number), 0) + 1 into new.number from public.client_invoices where company_id = new.company_id;
  end if;
  if new.status = 'paid' and new.paid_at is null then new.paid_at := now(); end if;
  if new.status <> 'paid' then new.paid_at := null; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists client_invoices_before on public.client_invoices;
create trigger client_invoices_before before insert or update on public.client_invoices for each row execute function public.client_invoices_before();

alter table public.client_invoices enable row level security;
drop policy if exists client_invoices_all on public.client_invoices;
create policy client_invoices_all on public.client_invoices for all
  using (public.is_member(company_id) and public.has_business_tools(company_id))
  with check (public.is_member(company_id) and public.has_business_tools(company_id));
drop policy if exists active_only_ins on public.client_invoices;
create policy active_only_ins on public.client_invoices as restrictive for insert with check (public.company_active(company_id));
drop policy if exists active_only_upd on public.client_invoices;
create policy active_only_upd on public.client_invoices as restrictive for update using (public.company_active(company_id));
revoke all on public.client_invoices from anon;
grant select, insert, update, delete on public.client_invoices to authenticated;

-- 3. payment details shown on client invoices
alter table public.companies add column if not exists payment_details text check (payment_details is null or length(payment_details) <= 1000);
grant update (payment_details) on public.companies to authenticated;

-- Public invoice page (/portal.html?i=<token>): marks it viewed the first time.
create or replace function public.get_client_invoice_public(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare i public.client_invoices%rowtype; cl public.clients%rowtype; co public.companies%rowtype;
begin
  select * into i from public.client_invoices where token = p_token for update;
  if not found or i.status in ('draft','void') then return null; end if;
  select * into cl from public.clients where id = i.client_id;
  select * into co from public.companies where id = i.company_id;
  if co.plan not in ('production','studio') then return null; end if;
  if i.status = 'sent' then
    update public.client_invoices set status = 'viewed', viewed_at = now() where id = i.id;
    insert into public.activity(company_id, job_id, message) values (i.company_id, i.job_id, format('%s opened invoice %s (%s)', cl.name, i.number, i.title));
    i.status := 'viewed';
  end if;
  return jsonb_build_object('number', i.number, 'title', i.title, 'items', i.items, 'vat_rate', i.vat_rate, 'subtotal', i.subtotal, 'vat', i.vat, 'total', i.total,
    'issue_date', i.issue_date, 'due_date', i.due_date, 'terms', i.terms, 'status', i.status, 'paid_at', i.paid_at,
    'overdue', (i.due_date is not null and i.due_date < current_date and i.status in ('sent','viewed')),
    'payment_details', co.payment_details, 'client_name', cl.name, 'portal_token', cl.portal_token,
    'company_name', co.name, 'company_logo', co.logo_url, 'company_email', co.reply_to_email, 'currency', co.currency);
end $$;
revoke all on function public.get_client_invoice_public(uuid) from public;
grant execute on function public.get_client_invoice_public(uuid) to anon, authenticated;

-- Client portal now lists invoices too.
create or replace function public.get_portal(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cl public.clients%rowtype; co public.companies%rowtype;
begin
  select * into cl from public.clients where portal_token = p_token;
  if not found then return null; end if;
  select * into co from public.companies where id = cl.company_id;
  if co.plan not in ('production','studio') then return null; end if;
  return jsonb_build_object('client_name', cl.name, 'contact_name', cl.contact_name, 'company_name', co.name, 'company_logo', co.logo_url, 'company_email', co.reply_to_email, 'currency', co.currency,
    'quotes', coalesce((select jsonb_agg(jsonb_build_object('token', q.token, 'number', q.number, 'title', q.title, 'status', q.status, 'total', q.total, 'sent_at', q.sent_at, 'valid_until', q.valid_until) order by q.created_at desc)
      from public.quotes q where q.client_id = cl.id and q.status <> 'draft'), '[]'::jsonb),
    'invoices', coalesce((select jsonb_agg(jsonb_build_object('token', i.token, 'number', i.number, 'title', i.title, 'status', i.status, 'total', i.total, 'issue_date', i.issue_date, 'due_date', i.due_date,
        'overdue', (i.due_date is not null and i.due_date < current_date and i.status in ('sent','viewed'))) order by i.created_at desc)
      from public.client_invoices i where i.client_id = cl.id and i.status not in ('draft','void')), '[]'::jsonb));
end $$;
