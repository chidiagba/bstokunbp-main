-- Disposable test database only, with auth.uid()/auth.jwt() fixtures or fixture auth users.
\set ON_ERROR_STOP on
begin;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
  begin
    insert into public.listings(user_id,title,make,model,year,price,vehicle_identifier)
    values ('00000000-0000-0000-0000-000000000001','Guest test','Toyota','Camry',2020,1,'GUESTTEST123');
    raise exception 'Guest listing insert unexpectedly succeeded';
  exception when insufficient_privilege then null; end;
  begin
    insert into storage.objects(bucket_id,name) values('vehicle-images','guest/photo.jpg');
    raise exception 'Guest media insert unexpectedly succeeded';
  exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$ begin
  begin
    insert into public.listings(user_id,title,make,model,year,price,vehicle_identifier)
    values (auth.uid(),'Anonymous test','Toyota','Camry',2020,1,'ANONYMOUS123');
    raise exception 'Anonymous session listing insert unexpectedly succeeded';
  exception when insufficient_privilege then null; end;
  begin
    insert into storage.objects(bucket_id,name) values('vehicle-images',auth.uid()::text||'/photo.jpg');
    raise exception 'Anonymous session photo insert unexpectedly succeeded';
  exception when insufficient_privilege then null; end;
  begin
    insert into storage.objects(bucket_id,name) values('vehicle-videos',auth.uid()::text||'/video.mp4');
    raise exception 'Anonymous session video insert unexpectedly succeeded';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
insert into public.listings(user_id,title,make,model,year,price,vehicle_identifier)
values (auth.uid(),'Account test','Toyota','Camry',2020,1,'REGISTERED123');
insert into storage.objects(bucket_id,name) values('vehicle-images',auth.uid()::text||'/photo.jpg');
insert into storage.objects(bucket_id,name) values('vehicle-videos',auth.uid()::text||'/video.mp4');
set constraints all immediate;
rollback;
