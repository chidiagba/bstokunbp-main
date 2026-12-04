alter table public.dealers
  add column if not exists full_legal_name text,
  add column if not exists email text,
  add column if not exists dealer_type text,
  add column if not exists bvn_or_nin text,
  add column if not exists date_of_birth date,
  add column if not exists gender text,
  add column if not exists address text,
  add column if not exists state text,
  add column if not exists city text,
  add column if not exists selfie_image_url text,
  add column if not exists cac_registration_number text,
  add column if not exists business_address_proof_url text,
  add column if not exists car_lot_photo_url text,
  add column if not exists utility_bill_url text,
  add column if not exists bank_account_name text,
  add column if not exists bank_account_number text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'dealers_dealer_type_check'
      and conrelid = 'public.dealers'::regclass
  ) then
    alter table public.dealers
      add constraint dealers_dealer_type_check
      check (dealer_type is null or dealer_type in ('individual_dealer', 'registered_company'))
      not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'dealers_gender_check'
      and conrelid = 'public.dealers'::regclass
  ) then
    alter table public.dealers
      add constraint dealers_gender_check
      check (gender is null or gender in ('male', 'female', 'other'))
      not valid;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'dealers'
      and indexname = 'dealers_user_id_unique'
  ) then
    create unique index dealers_user_id_unique on public.dealers (user_id);
  end if;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dealer-documents',
  'dealer-documents',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

alter table public.dealers enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'dealers'
      and policyname = 'Dealers can insert their own registration'
  ) then
    create policy "Dealers can insert their own registration"
      on public.dealers
      for insert
      to authenticated
      with check (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'dealers'
      and policyname = 'Dealers can update their own registration'
  ) then
    create policy "Dealers can update their own registration"
      on public.dealers
      for update
      to authenticated
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Dealers can upload their own documents'
  ) then
    create policy "Dealers can upload their own documents"
      on storage.objects
      for insert
      to authenticated
      with check (
        bucket_id = 'dealer-documents'
        and (storage.foldername(name))[1] = auth.uid()::text
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Dealers can read their own documents'
  ) then
    create policy "Dealers can read their own documents"
      on storage.objects
      for select
      to authenticated
      using (
        bucket_id = 'dealer-documents'
        and (storage.foldername(name))[1] = auth.uid()::text
      );
  end if;
end $$;
