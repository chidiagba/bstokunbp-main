-- Publish release metadata only AFTER the store release is available.
create table if not exists public.app_releases (
  platform text primary key check (platform in ('android', 'ios')),
  version_code integer not null check (version_code > 0),
  version_name text not null,
  store_url text not null check (store_url ~ '^https://(play\.google\.com/store/apps/details\?|apps\.apple\.com/)'),
  updated_at timestamptz not null default now()
);
alter table public.app_releases enable row level security;
grant select on public.app_releases to anon, authenticated;
revoke insert, update, delete on public.app_releases from anon, authenticated;
create policy "Anyone can read published releases" on public.app_releases for select to anon, authenticated using (true);

-- Client registration cannot award verification or preserve a badge after an identity change.
create or replace function public.protect_dealer_verification() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(auth.role(), '') = 'service_role' or current_user in ('postgres', 'supabase_admin') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.verification_status := 'pending';
    new.verification_mode := 'sandbox';
    new.verification_reference_id := null;
    new.verification_last_checked_at := null;
    new.verification_verified_at := null;
    new.verification_failure_reason := null;
  else
    if (new.verification_status, new.verification_mode, new.verification_reference_id,
        new.verification_last_checked_at, new.verification_verified_at, new.verification_failure_reason)
       is distinct from
       (old.verification_status, old.verification_mode, old.verification_reference_id,
        old.verification_last_checked_at, old.verification_verified_at, old.verification_failure_reason) then
      raise exception 'Dealer verification can only be updated by the verification service.';
    end if;
    if (new.full_legal_name, new.bvn_or_nin, new.date_of_birth, new.verification_document_type)
       is distinct from (old.full_legal_name, old.bvn_or_nin, old.date_of_birth, old.verification_document_type) then
      new.verification_status := 'pending';
      new.verification_reference_id := null;
      new.verification_verified_at := null;
      new.verification_failure_reason := 'Identity details changed. Verify again.';
    end if;
  end if;
  return new;
end;
$$;
create trigger protect_dealer_verification before insert or update on public.dealers
for each row execute function public.protect_dealer_verification();
update public.dealers set verification_status = 'requires_manual_review', verification_verified_at = null,
  verification_failure_reason = 'Sandbox checks cannot verify real dealers. Repeat verification in live mode.'
where verification_status = 'verified' and verification_mode is distinct from 'live';
