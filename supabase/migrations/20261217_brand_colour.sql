-- Brand colour (17 Dec 2026, Kieran): each company can pick one colour for its client-facing pages
-- (quotes, client invoices, the client portal and the enquiry form). Logo was already there.

alter table public.companies add column if not exists brand_color text
  check (brand_color is null or brand_color ~ '^#[0-9a-f]{6}$');
grant update (brand_color) on public.companies to authenticated; -- owners only, by the companies_edit policy

-- The colour for a client link. Returns only a hex colour (or null), nothing else about the company.
create or replace function public.brand_for(p_kind text, p_token uuid) returns text
language sql stable security definer set search_path to 'public' as $$
  select c.brand_color from public.companies c where c.id = (case p_kind
    when 'quote' then (select q.company_id from public.quotes q where q.token = p_token)
    when 'invoice' then (select i.company_id from public.client_invoices i where i.token = p_token)
    when 'portal' then (select cl.company_id from public.clients cl where cl.portal_token = p_token)
    when 'enquiry' then (select co.id from public.companies co where co.enquiry_key = p_token)
  end)
$$;
revoke all on function public.brand_for(text, uuid) from public;
grant execute on function public.brand_for(text, uuid) to anon, authenticated;
