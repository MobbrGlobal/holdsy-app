-- Field-level encryption for the most sensitive start form details. 3 Dec 2026, approved by Kieran.
-- NI number, sort code, account number and UTR are stored encrypted (pgcrypto, AES via pgp_sym_encrypt)
-- in start_forms.secure. The key is generated inside the database and kept in Supabase Vault; it never
-- leaves the server. start_forms.data only keeps masks (last digits) for display on crew links.
-- Decrypted values go only to signed-in members of the crew member's own company (start_form_secrets).
-- IMPORTANT: losing the Vault secret 'holdsy_start_form_key' makes these fields unreadable. Do not delete it.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'holdsy_start_form_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'holdsy_start_form_key', 'Encrypts start form bank, NI and UTR fields. Never delete.');
  end if;
end $$;

alter table public.start_forms add column if not exists secure bytea;

create or replace function private.sf_key() returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'holdsy_start_form_key' limit 1
$$;
create or replace function private.sf_enc(j jsonb) returns bytea language sql stable security definer set search_path = '' as $$
  select case when j is null or j = '{}'::jsonb then null else extensions.pgp_sym_encrypt(j::text, private.sf_key(), 'cipher-algo=aes256') end
$$;
create or replace function private.sf_dec(b bytea) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when b is null then '{}'::jsonb else extensions.pgp_sym_decrypt(b, private.sf_key())::jsonb end
$$;
revoke all on function private.sf_key(), private.sf_enc(jsonb), private.sf_dec(bytea) from public, anon, authenticated;

-- Masks that are safe to show on a crew link or in the public part of the row.
create or replace function private.sf_masks(s jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'ni_last3', case when s ? 'ni_number' then right(s->>'ni_number', 3) end,
    'account_last4', case when s ? 'account_number' then right(s->>'account_number', 4) end,
    'sort_last2', case when s ? 'sort_code' then right(s->>'sort_code', 2) end,
    'utr_last3', case when s ? 'utr' then right(s->>'utr', 3) end))
$$;

create or replace function public.startform_save(p_token uuid, p_data jsonb, p_ins jsonb, p_rtw jsonb, p_declared boolean)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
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
  -- work on the full picture: public part (without old masks) plus decrypted secrets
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
  foreach k in array array['insurance','rtw'] loop
    p := case k when 'insurance' then p_ins->>'file' else p_rtw->>'file' end;
    if p is not null and p <> '' then
      if p !~ '^incoming/[0-9a-f-]{36}\.(pdf|docx?|jpe?g|png|heic|heif)$' then raise exception 'Upload failed, please try again'; end if;
      if not exists (select 1 from storage.objects where bucket_id = 'docs' and name = p) then raise exception 'Upload failed, please try again'; end if;
      if exists (select 1 from public.files where bucket = 'docs' and path = p) then raise exception 'Upload failed, please try again'; end if;
      insert into public.files(company_id, crew_id, kind, name, bucket, path, uploaded_by)
        values (c.company_id, c.id, k, case k when 'insurance' then 'Insurance certificate' else 'Right to work document' end, 'docs', p, 'crew') returning id into fid;
      if k = 'insurance' then update public.start_forms set insurance_file = fid where crew_id = c.id;
      else update public.start_forms set rtw_file = fid, rtw_checked_by = null, rtw_checked_at = null where crew_id = c.id; end if;
    end if;
  end loop;
  if c.email is null and d ? 'email' then update public.crew set email = lower(d->>'email') where id = c.id; end if;
  insert into public.activity(company_id, message) values (c.company_id,
    format('%s %s their start form', c.name, case when first_time then 'filled in' else 'updated' end));
  return jsonb_build_object('ok', true);
end $function$;

-- Crew link: public part only. Secrets come back as masks (already stored in data).
create or replace function public.startform_get(p_token uuid)
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare c public.crew%rowtype; co public.companies%rowtype; f public.start_forms%rowtype; d jsonb;
begin
  select * into c from public.crew where avail_token = p_token;
  if not found then return jsonb_build_object('ok', false); end if;
  select * into co from public.companies where id = c.company_id;
  select * into f from public.start_forms where crew_id = c.id;
  d := coalesce(f.data, '{}'::jsonb) - array['ni_number','sort_code','account_number','utr'];
  return jsonb_build_object('ok', true, 'name', c.name, 'email', c.email, 'phone', c.phone, 'company', co.name, 'logo', co.logo_url,
    'data', d, 'submitted_at', f.submitted_at,
    'insurance_provider', f.insurance_provider, 'insurance_policy', f.insurance_policy, 'insurance_expiry', f.insurance_expiry, 'has_insurance_file', f.insurance_file is not null,
    'rtw_type', f.rtw_type, 'rtw_expiry', f.rtw_expiry, 'has_rtw_file', f.rtw_file is not null);
end $function$;

-- Crew invoice link: only the last 4 of the account number.
create or replace function public.invoice_portal_get(p_token uuid)
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare c public.crew%rowtype; co public.companies%rowtype; f public.start_forms%rowtype;
begin
  select * into c from public.crew where avail_token = p_token;
  if not found then return jsonb_build_object('ok', false); end if;
  select * into co from public.companies where id = c.company_id;
  select * into f from public.start_forms where crew_id = c.id;
  return jsonb_build_object('ok', true, 'name', c.name, 'company', co.name, 'logo', co.logo_url, 'currency', co.currency,
    'vat_number', f.data->>'vat_number', 'company_name', f.data->>'company_name', 'legal_name', f.data->>'legal_name',
    'bank_last4', f.data->>'account_last4', 'has_form', f.submitted_at is not null,
    'bookings', coalesce((select jsonb_agg(b order by b->>'start' desc) from (
        select jsonb_build_object('job_id', j.id, 'job', j.title, 'start', j.start_date, 'end', coalesce(j.end_date, j.start_date), 'location', j.location,
          'roles', string_agg(r.title, ', '), 'rate', max(coalesce(a.agreed_rate, r.day_rate)), 'days', public.job_days(j),
          'expected', sum(coalesce(a.agreed_rate, r.day_rate, 0)) * public.job_days(j)) b
          from public.asks a join public.jobs j on j.id = a.job_id join public.job_roles r on r.id = a.role_id
         where a.crew_id = c.id and a.status = 'confirmed' and j.status <> 'cancelled'
         group by j.id) x), '[]'::jsonb),
    'invoices', coalesce((select jsonb_agg(jsonb_build_object('job_id', i.job_id, 'number', i.number, 'total', i.total, 'status', i.status, 'query_note', i.query_note,
          'invoice_date', i.invoice_date, 'lines', i.lines, 'vat_rate', i.vat_rate, 'paid_at', i.paid_at, 'has_file', i.file_id is not null) order by i.created_at desc)
        from public.invoices i where i.crew_id = c.id and i.status <> 'void'), '[]'::jsonb));
end $function$;

-- The company's own team (signed in) gets the decrypted values, for the start form view and payment runs.
create or replace function public.start_form_secrets(p_company uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_member(p_company) then raise exception 'Not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('crew_id', f.crew_id) || private.sf_dec(f.secure))
    from public.start_forms f where f.company_id = p_company and f.secure is not null), '[]'::jsonb);
end $$;
revoke all on function public.start_form_secrets(uuid) from public, anon;
grant execute on function public.start_form_secrets(uuid) to authenticated;

-- The encrypted column is never sent to the browser: per-column read access that leaves it out.
revoke select on public.start_forms from anon, authenticated;
grant select (crew_id, company_id, data, insurance_provider, insurance_policy, insurance_expiry, insurance_file, rtw_type, rtw_expiry, rtw_file,
  rtw_checked_by, rtw_checked_at, declared, submitted_at, updated_at, ins_notice, rtw_notice) on public.start_forms to authenticated;
