-- VIN/chassis input is no longer required to create or edit a listing.
-- Preserve private identifiers already supplied by sellers and compatibility
-- with older clients that still submit one.
begin;
create or replace function public.enforce_unique_vehicle_identity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare normalized text;
begin
  normalized := upper(regexp_replace(coalesce(new.vehicle_identifier, ''), '[[:space:]-]', '', 'g'));
  if normalized <> '' then
    if normalized !~ '^[A-Z0-9]{5,30}$' then
      raise exception using errcode = '23514', message = 'Enter a valid VIN or chassis number (5–30 letters and numbers).';
    end if;
    insert into public.listing_vehicle_identities (listing_id, identifier)
      values (new.id, normalized)
      on conflict (listing_id) do update set identifier = excluded.identifier;
  end if;
  new.vehicle_identifier := null;
  return new;
end;
$$;
revoke all on function public.enforce_unique_vehicle_identity() from public, anon, authenticated;
commit;
