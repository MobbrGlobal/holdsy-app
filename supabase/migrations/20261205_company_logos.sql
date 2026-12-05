-- Company logos: public images shown on quotes, invoices, the client portal and job board.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 1048576, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 1048576, allowed_mime_types = array['image/png','image/jpeg','image/webp'];

drop policy if exists "logos owner upload" on storage.objects;
create policy "logos owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and name ~ '^[0-9a-f-]{36}/logo-[0-9a-z]{6,40}\.(png|jpg|webp)$' and public.is_owner(((storage.foldername(name))[1])::uuid));
drop policy if exists "logos owner delete" on storage.objects;
create policy "logos owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' and public.is_owner(((storage.foldername(name))[1])::uuid));

-- Only our own logo storage can be used as a company logo.
alter table public.companies drop constraint if exists companies_logo_url_ours;
alter table public.companies add constraint companies_logo_url_ours check (logo_url is null or logo_url like 'https://hiudnsbslwwesqlpmqhy.supabase.co/storage/v1/object/public/logos/%');
