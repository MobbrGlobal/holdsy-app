-- US accounts. Every company gets a country. It decides date format and wording in the app and on crew pages,
-- and whether UK-only features (right-to-work checks, UK bank details, payment-run bank files) show.
-- Every existing company is set to GB, and GB stays the default, so nothing changes for UK accounts.
alter table public.companies
  add column if not exists country text not null default 'GB'
  constraint companies_country_check check (country ~ '^[A-Z]{2}$');
-- Owners can change it from Settings (RLS already limits company updates to the company's owner).
grant update (country) on public.companies to authenticated;

-- US paperwork on files: a label says which file is a W-9 (kind 'other') or a signed deal memo (kind 'contract').
-- A new nullable column, so existing files and the UK app are untouched.
alter table public.files add column if not exists label text
  constraint files_label_check check (label is null or label in ('w9','deal_memo'));

-- Crew pages (no login) ask which country the company is in, from the private link they were sent.
-- Returns only a two-letter code, and GB for anything it doesn't recognise.
create or replace function public.token_country(p_token uuid)
 returns text
 language sql
 stable
 security definer
 set search_path to 'public'
as $function$
  select coalesce((
    select co.country from public.companies co where co.id = coalesce(
      (select company_id from public.crew where avail_token = p_token limit 1),
      (select company_id from public.asks where token = p_token limit 1),
      (select company_id from public.memos where token = p_token limit 1),
      (select company_id from public.call_sheet_recipients where token = p_token limit 1),
      (select company_id from public.clients where portal_token = p_token limit 1),
      (select company_id from public.quotes where token = p_token limit 1),
      (select company_id from public.client_invoices where token = p_token limit 1),
      (select company_id from public.job_posts where token = p_token limit 1),
      (select id from public.companies where enquiry_key = p_token limit 1))
  ), 'GB');
$function$;
revoke all on function public.token_country(uuid) from public;
grant execute on function public.token_country(uuid) to anon, authenticated, service_role;

-- Start form: also says the company's country and whether a W-9 is on file.
create or replace function public.startform_get(p_token uuid)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare c public.crew%rowtype; co public.companies%rowtype; f public.start_forms%rowtype; d jsonb;
begin
  select * into c from public.crew where avail_token = p_token;
  if not found then return jsonb_build_object('ok', false); end if;
  select * into co from public.companies where id = c.company_id;
  select * into f from public.start_forms where crew_id = c.id;
  d := coalesce(f.data, '{}'::jsonb) - array['ni_number','sort_code','account_number','utr'];
  return jsonb_build_object('ok', true, 'name', c.name, 'email', c.email, 'phone', c.phone, 'company', co.name, 'logo', co.logo_url,
    'country', co.country,
    'data', d, 'submitted_at', f.submitted_at,
    'insurance_provider', f.insurance_provider, 'insurance_policy', f.insurance_policy, 'insurance_expiry', f.insurance_expiry, 'has_insurance_file', f.insurance_file is not null,
    'rtw_type', f.rtw_type, 'rtw_expiry', f.rtw_expiry, 'has_rtw_file', f.rtw_file is not null,
    'has_w9_file', exists (select 1 from public.files x where x.crew_id = c.id and x.label = 'w9'));
end $function$;

-- Start form save: same signature. A US form can add a W-9 upload as p_ins->>'w9_file'. The UK form never sends it, and the rest is unchanged.
create or replace function public.startform_save(p_token uuid, p_data jsonb, p_ins jsonb, p_rtw jsonb, p_declared boolean)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare c public.crew%rowtype; f public.start_forms%rowtype; d jsonb := '{}'::jsonb; k text; v text; fid uuid; p text; first_time boolean; sec jsonb;
  allowed text[] := array['legal_name','pronouns','dob','address','postcode','phone','email','ni_number','employment','company_name','company_number','utr','vat_number',
                          'bank_name','account_name','sort_code','account_number','emergency_name','emergency_relation','emergency_phone','dietary','access','notes'];
  secret_keys text[] := array['ni_number','sort_code','account_number','utr'];
begin
  select * into c from public.crew where avail_token = p_token for update;
  if not found then return jsonb_build_object('ok', false); end if;
  if not coalesce(p_declared, false) then raise exception 'Please tick the declaration'; end if;
  select * into f from public.start_forms where crew_id = c.id for update;
  first_time := not found or f.submitted_at is null;
  d := (coalesce(f.data, '{}'::jsonb) - array['ni_last3','account_last4','sort_last2','utr_last3']) || private.sf_dec(f.secure);
  foreach k in array allowed loop
    if p_data ? k then
      v := left(trim(coalesce(p_data->>k, '')), 500);
      if v = '' and k = any(secret_keys) and d ? k then continue; end if;
      if k = 'sort_code' and v <> '' and regexp_replace(v, '\D', '', 'g') !~ '^\d{6}$' then raise exception 'Sort code should be 6 digits'; end if;
      if k = 'account_number' and v <> '' and regexp_replace(v, '\D', '', 'g') !~ '^\d{8}$' then raise exception 'Account number should be 8 digits'; end if;
      if k = 'ni_number' and v <> '' and upper(regexp_replace(v, '\s', '', 'g')) !~ '^[A-Z]{2}\d{6}[A-D]$' then raise exception 'That National Insurance number doesn''t look right'; end if;
      if k in ('sort_code','account_number') then v := regexp_replace(v, '\D', '', 'g'); end if;
      if k = 'ni_number' then v := upper(regexp_replace(v, '\s', '', 'g')); end if;
      if k = 'utr' then v := regexp_replace(v, '\s', '', 'g'); end if;
      if v = '' then d := d - k; else d := d || jsonb_build_object(k, v); end if;
    end if;
  end loop;
  if coalesce(d->>'legal_name', '') = '' then raise exception 'Please add your full legal name'; end if;
  sec := (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from jsonb_each(d) where key = any(secret_keys));
  d := (d - secret_keys) || private.sf_masks(sec);
  insert into public.start_forms(crew_id, company_id) values (c.id, c.company_id) on conflict (crew_id) do nothing;
  update public.start_forms set data = d, secure = private.sf_enc(sec), declared = true, submitted_at = now(), updated_at = now(),
    insurance_provider = left(nullif(trim(p_ins->>'provider'), ''), 200), insurance_policy = left(nullif(trim(p_ins->>'policy'), ''), 200),
    insurance_expiry = nullif(p_ins->>'expiry', '')::date,
    rtw_type = nullif(p_rtw->>'type', ''), rtw_expiry = nullif(p_rtw->>'expiry', '')::date,
    ins_notice = case when insurance_expiry is distinct from nullif(p_ins->>'expiry', '')::date then null else ins_notice end,
    rtw_notice = case when rtw_expiry is distinct from nullif(p_rtw->>'expiry', '')::date then null else rtw_notice end
  where crew_id = c.id;
  foreach k in array array['insurance','rtw','w9'] loop
    p := case k when 'insurance' then p_ins->>'file' when 'rtw' then p_rtw->>'file' else p_ins->>'w9_file' end;
    if p is not null and p <> '' then
      if p !~ '^incoming/[0-9a-f-]{36}\.(pdf|docx?|jpe?g|png|heic|heif)$' then raise exception 'Upload failed, please try again'; end if;
      if not exists (select 1 from storage.objects where bucket_id = 'docs' and name = p) then raise exception 'Upload failed, please try again'; end if;
      if exists (select 1 from public.files where bucket = 'docs' and path = p) then raise exception 'Upload failed, please try again'; end if;
      insert into public.files(company_id, crew_id, kind, name, bucket, path, uploaded_by, label)
        values (c.company_id, c.id, case k when 'w9' then 'other' else k end, case k when 'insurance' then 'Insurance certificate' when 'rtw' then 'Right to work document' else 'W-9' end, 'docs', p, 'crew', case k when 'w9' then 'w9' end) returning id into fid;
      if k = 'insurance' then update public.start_forms set insurance_file = fid where crew_id = c.id;
      elsif k = 'rtw' then update public.start_forms set rtw_file = fid, rtw_checked_by = null, rtw_checked_at = null where crew_id = c.id; end if;
    end if;
  end loop;
  if c.email is null and d ? 'email' then update public.crew set email = lower(d->>'email') where id = c.id; end if;
  insert into public.activity(company_id, message) values (c.company_id,
    format('%s %s their start form', c.name, case when first_time then 'filled in' else 'updated' end));
  return jsonb_build_object('ok', true);
end $function$;
