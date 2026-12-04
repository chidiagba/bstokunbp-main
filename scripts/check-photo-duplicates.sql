-- Run only in the isolated fixture database created for this change.
\set ON_ERROR_STOP on
begin;
insert into public.profiles values
 ('00000000-0000-0000-0000-000000000001','08012345678'),
 ('00000000-0000-0000-0000-000000000002','+2348012345678'),
 ('00000000-0000-0000-0000-000000000003','');
set session authorization authenticator;
set role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',false);
insert into public.listings(id,user_id,title,make,model,year,color,mileage,image_urls,created_at) values
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','Original','Toyota','Camry',2020,'Blue',10000,array['https://test/a','https://test/b'],'2020-01-01'),
 ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000002','Duplicate',' toyota ','CAMRY',2020,'blue',11999,array['https://test/c','https://test/d'],'2020-01-02'),
 ('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','Detail match','Toyota','Camry',2020,'Blue',10000,array['https://test/e','https://test/f'],'2020-01-03'),
 ('10000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000003','Different seller','Toyota','Camry',2020,'Blue',10000,array['https://test/g'],'2020-01-04');
select public.complete_duplicate_check('10000000-0000-0000-0000-000000000001',1,
 jsonb_build_array(jsonb_build_object('url','https://test/a','hash',repeat('0011',16)),jsonb_build_object('url','https://test/b','hash',repeat('11110000',8))));
select public.complete_duplicate_check('10000000-0000-0000-0000-000000000002',1,
 jsonb_build_array(jsonb_build_object('url','https://test/c','hash',repeat('0011',16)),jsonb_build_object('url','https://test/d','hash',repeat('11110000',8))));
select public.complete_duplicate_check('10000000-0000-0000-0000-000000000003',1,
 jsonb_build_array(jsonb_build_object('url','https://test/e','hash',repeat('1100',16)),jsonb_build_object('url','https://test/f','hash',repeat('00001111',8))));
select public.complete_duplicate_check('10000000-0000-0000-0000-000000000004',1,
 jsonb_build_array(jsonb_build_object('url','https://test/g','hash',repeat('0',64))));
do $$ begin
 if (select duplicate_status from public.listings where title='Original')<>'clear' then raise exception 'Original not clear'; end if;
 if (select duplicate_status from public.listings where title='Duplicate')<>'likely_duplicate' then raise exception 'Reused photos not detected'; end if;
 if not exists(select 1 from public.find_similar_listings('10000000-0000-0000-0000-000000000002') where same_phone and not same_seller) then raise exception 'Phone normalization failed'; end if;
 if (select duplicate_status from public.listings where title='Detail match')<>'possible_duplicate' then raise exception 'Details not flagged'; end if;
 if (select duplicate_status from public.listings where title='Different seller')<>'clear' then raise exception 'Blank images or empty phones caused a false match'; end if;
 if public.duplicate_phone('08012345678')<>public.duplicate_phone('+2348012345678') then raise exception 'Local phone mismatch'; end if;
end $$;
set role anon;
select set_config('request.jwt.claims','{"role":"anon"}',false);
do $$ begin
 if exists(select 1 from public.listings where title='Duplicate') then raise exception 'Duplicate publicly visible'; end if;
 begin perform * from public.listing_image_hashes; raise exception 'Hashes exposed'; exception when insufficient_privilege then null; end;
 begin perform public.find_similar_listings('10000000-0000-0000-0000-000000000001'); raise exception 'Matching RPC exposed'; exception when insufficient_privilege then null; end;
end $$;
set role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000002"}',false);
do $$ begin
 if not exists(select 1 from public.listings where title='Duplicate') then raise exception 'Owner cannot see review state'; end if;
 begin update public.listings set duplicate_status='clear' where title='Duplicate'; raise exception 'Seller bypassed review'; exception when insufficient_privilege then null; end;
 begin perform public.duplicate_review_queue(); raise exception 'Seller accessed admin queue'; exception when insufficient_privilege then null; end;
end $$;
insert into public.listings(id,user_id,title,make,model,year,color,mileage,image_urls,duplicate_status,created_at)
 values('10000000-0000-0000-0000-000000000005',auth.uid(),'Bypass attempt','Ford','Focus',2021,'Red',1,array['https://test/new'],'approved','1800-01-01');
do $$ begin
 if (select duplicate_status from public.listings where title='Bypass attempt')<>'unchecked' then raise exception 'Insert bypassed checking'; end if;
 if (select created_at from public.listings where title='Bypass attempt')<'2000-01-01' then raise exception 'Seller backdated a duplicate'; end if;
end $$;
update public.listings set created_at='1800-01-01' where title='Bypass attempt';
do $$ begin
 if (select created_at from public.listings where title='Bypass attempt')<'2000-01-01' then raise exception 'Seller edited canonical date'; end if;
end $$;
set role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',false);
do $$ begin
 if not exists(select 1 from public.duplicate_check_jobs where listing_id='10000000-0000-0000-0000-000000000005') then raise exception 'No durable scan job'; end if;
end $$;
select public.complete_duplicate_check('10000000-0000-0000-0000-000000000005',1,'[]','[{"url":"https://test/new","error":"Download failed"}]');
do $$ begin
 if (select duplicate_status from public.listings where title='Bypass attempt')<>'unchecked' then raise exception 'Failed scan was cleared'; end if;
end $$;
select public.approve_duplicate_listing('10000000-0000-0000-0000-000000000002',1);
do $$ begin
 if (select duplicate_status from public.listings where title='Duplicate')<>'approved' then raise exception 'Approval failed'; end if;
end $$;
set role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000002","app_metadata":{"role":"admin"}}',false);
select count(*) from public.duplicate_review_queue();
update public.listings set image_urls=array['https://test/changed'] where title='Duplicate';
set role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',false);
do $$ declare result jsonb; begin
 if (select duplicate_status from public.listings where title='Duplicate')<>'unchecked' then raise exception 'Changed approved listing skipped review'; end if;
 if (select duplicate_revision from public.listings where title='Duplicate')<>2 then raise exception 'Revision not incremented'; end if;
 result:=public.complete_duplicate_check('10000000-0000-0000-0000-000000000002',1,'[]');
 if not (result->>'stale')::boolean then raise exception 'Stale scan applied'; end if;
 begin perform public.approve_duplicate_listing('10000000-0000-0000-0000-000000000002',1); raise exception 'Stale approval applied'; exception when raise_exception then
   if sqlerrm='Stale approval applied' then raise; end if;
 end;
end $$;
-- Backfill/concurrent ordering: a newer completed listing is requeued when an
-- older original later contributes matching fingerprints.
insert into public.listings(id,user_id,title,make,model,year,color,mileage,image_urls,created_at) values
 ('10000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000001','Late original','Honda','Civic',2020,'White',1,array['https://test/late'],'2019-01-01');
select public.complete_duplicate_check('10000000-0000-0000-0000-000000000006',1,
 jsonb_build_array(jsonb_build_object('url','https://test/late','hash',repeat('1100',16))));
do $$ begin
 if not exists(select 1 from public.duplicate_check_jobs where listing_id='10000000-0000-0000-0000-000000000003') then raise exception 'Late original did not requeue candidate'; end if;
end $$;
-- Deleting an earlier listing must not be blocked by protected duplicate_of.
set role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000001"}',false);
delete from public.listings where title='Original';
reset role;
reset session authorization;
rollback;
