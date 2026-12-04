-- Exercise the deployed trigger with temporary rows only; no real listings change.
begin;
create temporary table optional_identity_test (id uuid, vehicle_identifier text, title text);
create trigger identity_test before insert or update on optional_identity_test
  for each row execute function public.enforce_unique_vehicle_identity();
insert into optional_identity_test values (gen_random_uuid(), null, 'No VIN');
insert into optional_identity_test values (gen_random_uuid(), '', 'Empty VIN');
update optional_identity_test set title = 'Edit without VIN';
do $$ begin
  if (select count(*) from optional_identity_test) <> 2 then
    raise exception 'Listings without VIN were rejected';
  end if;
  if exists (select 1 from optional_identity_test where vehicle_identifier is not null) then
    raise exception 'Public identifier was not cleared';
  end if;
end $$;
rollback;
