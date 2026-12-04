-- Run against a disposable database with the listings schema and identity migration.
-- All fixtures roll back. Tests exercise owner/dealer conflicts and seller privacy.
\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
insert into public.listings(id, user_id, title, make, model, year, price, vehicle_identifier)
values ('10000000-0000-0000-0000-000000000001', auth.uid(), 'Duplicate test', 'Toyota', 'Camry', 2020, 1, 'abc-123 456');
do $$ begin
  if exists (select 1 from public.listings where vehicle_identifier is not null) then raise exception 'Identifier leaked to public listings'; end if;
  if not exists (select 1 from public.listing_vehicle_identities where identifier = 'ABC123456') then raise exception 'Identifier not normalized'; end if;
  if public.vehicle_identifier_available('abc123456') then raise exception 'Same seller duplicate allowed'; end if;
  if not public.vehicle_identifier_available('abc123456', '10000000-0000-0000-0000-000000000001') then raise exception 'Own edit rejected'; end if;
end $$;
update public.listings set title = 'Own edit' where id = '10000000-0000-0000-0000-000000000001';
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
do $$ begin
  if exists (select 1 from public.listing_vehicle_identities) then raise exception 'Other seller identifier leaked'; end if;
  if public.vehicle_identifier_available('abc-123456', '10000000-0000-0000-0000-000000000001') then raise exception 'Other seller bypassed precheck'; end if;
  begin
    insert into public.listings(user_id, title, make, model, year, price, vehicle_identifier)
    values (auth.uid(), 'Dealer copy', 'Toyota', 'Camry', 2020, 1, 'ABC123456');
    raise exception 'Cross-account duplicate allowed';
  exception when unique_violation then null; end;
  insert into public.listings(id, user_id, title, make, model, year, price)
    values ('10000000-0000-0000-0000-000000000003', auth.uid(), 'No VIN required', 'Toyota', 'Camry', 2020, 1);
  update public.listings set title = 'Edited without VIN'
    where id = '10000000-0000-0000-0000-000000000003';
  if exists (select 1 from public.listing_vehicle_identities where listing_id = '10000000-0000-0000-0000-000000000003') then
    raise exception 'An identifier was fabricated';
  end if;
  begin
    insert into public.listings(user_id, title, make, model, year, price, vehicle_identifier) values (auth.uid(), 'Bad VIN', 'Toyota', 'Camry', 2020, 1, '???');
    raise exception 'Invalid identifier allowed';
  exception when check_violation then null; end;
  begin
    delete from public.listing_vehicle_identities;
    raise exception 'Direct deletion allowed';
  exception when insufficient_privilege then null; end;
end $$;
-- Same specifications are allowed for a different physical car.
insert into public.listings(id, user_id, title, make, model, year, price, vehicle_identifier)
values ('10000000-0000-0000-0000-000000000002', auth.uid(), 'Different car', 'Toyota', 'Camry', 2020, 1, 'DIFFERENT123');
do $$ begin
  begin
    update public.listings set vehicle_identifier = 'ABC123456' where id = '10000000-0000-0000-0000-000000000002';
    raise exception 'Duplicate edit allowed';
  exception when unique_violation then null; end;
  if not exists (select 1 from public.listing_vehicle_identities where identifier = 'DIFFERENT123') then raise exception 'Failed edit lost identity'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
delete from public.listings where id = '10000000-0000-0000-0000-000000000001';
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
do $$ begin
  if not public.vehicle_identifier_available('ABC123456') then raise exception 'Deleted listing still reserves identity'; end if;
end $$;
-- Force deferred foreign keys before rolling the fixture back.
set constraints all immediate;
rollback;
