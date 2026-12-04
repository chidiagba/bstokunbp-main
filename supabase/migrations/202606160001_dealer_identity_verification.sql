alter table public.dealers
  add column if not exists verification_status text default 'pending',
  add column if not exists verification_document_type text,
  add column if not exists verification_mode text default 'sandbox',
  add column if not exists verification_reference_id text,
  add column if not exists verification_last_checked_at timestamptz,
  add column if not exists verification_verified_at timestamptz,
  add column if not exists verification_failure_reason text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'dealers_verification_status_check'
      and conrelid = 'public.dealers'::regclass
  ) then
    alter table public.dealers
      add constraint dealers_verification_status_check
      check (verification_status in ('pending', 'verified', 'failed', 'requires_manual_review'))
      not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'dealers_verification_document_type_check'
      and conrelid = 'public.dealers'::regclass
  ) then
    alter table public.dealers
      add constraint dealers_verification_document_type_check
      check (verification_document_type is null or verification_document_type in ('nin', 'bvn', 'drivers_license', 'passport'))
      not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'dealers_verification_mode_check'
      and conrelid = 'public.dealers'::regclass
  ) then
    alter table public.dealers
      add constraint dealers_verification_mode_check
      check (verification_mode in ('sandbox', 'live'))
      not valid;
  end if;
end $$;

create table if not exists public.dealer_verifications (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid not null references public.dealers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null default 'dojah',
  verification_mode text not null default 'sandbox',
  document_type text not null,
  identifier_last4 text,
  verification_status text not null,
  provider_reference text,
  request_payload jsonb not null default '{}'::jsonb,
  provider_response jsonb,
  verified_full_name text,
  verified_date_of_birth date,
  verified_gender text,
  matched_full_name boolean not null default false,
  matched_date_of_birth boolean not null default false,
  matched_gender boolean not null default false,
  failure_reason text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'dealer_verifications_document_type_check'
      and conrelid = 'public.dealer_verifications'::regclass
  ) then
    alter table public.dealer_verifications
      add constraint dealer_verifications_document_type_check
      check (document_type in ('nin', 'bvn', 'drivers_license', 'passport'))
      not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'dealer_verifications_status_check'
      and conrelid = 'public.dealer_verifications'::regclass
  ) then
    alter table public.dealer_verifications
      add constraint dealer_verifications_status_check
      check (verification_status in ('pending', 'verified', 'failed', 'requires_manual_review'))
      not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'dealer_verifications_mode_check'
      and conrelid = 'public.dealer_verifications'::regclass
  ) then
    alter table public.dealer_verifications
      add constraint dealer_verifications_mode_check
      check (verification_mode in ('sandbox', 'live'))
      not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'dealer_verifications_gender_check'
      and conrelid = 'public.dealer_verifications'::regclass
  ) then
    alter table public.dealer_verifications
      add constraint dealer_verifications_gender_check
      check (verified_gender is null or verified_gender in ('male', 'female', 'other'))
      not valid;
  end if;
end $$;

create index if not exists dealer_verifications_dealer_id_idx on public.dealer_verifications (dealer_id, created_at desc);
create index if not exists dealer_verifications_user_id_idx on public.dealer_verifications (user_id, created_at desc);

alter table public.dealer_verifications enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'dealer_verifications'
      and policyname = 'Dealers can read their own verification attempts'
  ) then
    create policy "Dealers can read their own verification attempts"
      on public.dealer_verifications
      for select
      to authenticated
      using (auth.uid() = user_id);
  end if;
end $$;