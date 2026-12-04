-- Identifiers are private. The public listings column accepts input only;
-- the trigger moves it into the protected identity table before saving.
begin;
alter table public.listings add column if not exists vehicle_identifier text;

create table public.listing_vehicle_identities (
  listing_id uuid primary key references public.listings(id) on delete cascade
    deferrable initially deferred,
  identifier text not null,
  constraint listing_vehicle_identities_identifier_key unique (identifier),
  constraint listing_vehicle_identities_identifier_format check (identifier ~ '^[A-Z0-9]{5,30}$')
);
alter table public.listing_vehicle_identities enable row level security;
revoke all on public.listing_vehicle_identities from public, anon, authenticated;
grant select on public.listing_vehicle_identities to authenticated;
create policy "Sellers can read their own vehicle identifier"
  on public.listing_vehicle_identities for select to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.user_id = auth.uid()));

create function public.enforce_unique_vehicle_identity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare normalized text;
begin
  normalized := upper(regexp_replace(coalesce(new.vehicle_identifier, ''), '[[:space:]-]', '', 'g'));
  if normalized = '' then
    if tg_op = 'INSERT' or not exists (
      select 1 from public.listing_vehicle_identities where listing_id = new.id
    ) then
      raise exception using errcode = '23514', message = 'Enter the vehicle VIN or chassis number before publishing.';
    end if;
  else
    if normalized !~ '^[A-Z0-9]{5,30}$' then
      raise exception using errcode = '23514', message = 'Enter a valid VIN or chassis number (5–30 letters and numbers).';
    end if;
    -- The global unique constraint arbitrates concurrent requests, across accounts.
    insert into public.listing_vehicle_identities (listing_id, identifier)
      values (new.id, normalized)
      on conflict (listing_id) do update set identifier = excluded.identifier;
  end if;
  new.vehicle_identifier := null;
  return new;
end;
$$;
revoke all on function public.enforce_unique_vehicle_identity() from public, anon, authenticated;
create trigger enforce_unique_vehicle_identity
  before insert or update on public.listings
  for each row execute function public.enforce_unique_vehicle_identity();

-- Early feedback before media upload. This exposes no listing or seller details.
-- The trigger above remains authoritative if concurrent requests pass this check.
create function public.vehicle_identifier_available(identifier_input text, excluding_listing_id uuid default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare normalized text;
begin
  if auth.uid() is null then
    raise exception 'Sign in before publishing a listing.' using errcode = '42501';
  end if;
  normalized := upper(regexp_replace(coalesce(identifier_input, ''), '[[:space:]-]', '', 'g'));
  if normalized !~ '^[A-Z0-9]{5,30}$' then
    raise exception 'Enter a valid VIN or chassis number (5–30 letters and numbers).' using errcode = '23514';
  end if;
  return not exists (
    select 1 from public.listing_vehicle_identities i
    join public.listings l on l.id = i.listing_id
    where i.identifier = normalized
      and not (l.id = coalesce(excluding_listing_id, '00000000-0000-0000-0000-000000000000'::uuid)
        and l.user_id = auth.uid())
  );
end;
$$;
revoke all on function public.vehicle_identifier_available(text, uuid) from public, anon;
grant execute on function public.vehicle_identifier_available(text, uuid) to authenticated;
comment on column public.listings.vehicle_identifier is 'Input only: moved to a seller-private table and cleared by trigger.';
commit;
