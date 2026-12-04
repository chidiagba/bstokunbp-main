begin;
-- Existing inventory stays visible during the initial background scan.
alter table public.listings
  add column duplicate_status text not null default 'unchecked'
    check (duplicate_status in ('unchecked','clear','possible_duplicate','likely_duplicate','approved')),
  add column duplicate_of uuid references public.listings(id) on delete set null,
  add column duplicate_reasons jsonb not null default '[]',
  add column duplicate_errors jsonb not null default '[]',
  add column duplicate_revision bigint not null default 1,
  add column duplicate_checked_at timestamptz;
update public.listings set duplicate_status = 'clear';
create index listings_duplicate_status_idx on public.listings(duplicate_status);

create table public.listing_image_hashes (
  listing_id uuid not null references public.listings(id) on delete cascade,
  url text not null,
  revision bigint not null,
  dhash bit(64) not null,
  primary key(listing_id, url)
);
alter table public.listing_image_hashes enable row level security;
revoke all on public.listing_image_hashes from public, anon, authenticated;
grant all on public.listing_image_hashes to service_role;

create table public.duplicate_check_jobs (
  listing_id uuid primary key references public.listings(id) on delete cascade,
  revision bigint not null,
  attempts int not null default 0,
  available_at timestamptz not null default now(),
  leased_until timestamptz,
  last_error text
);
alter table public.duplicate_check_jobs enable row level security;
revoke all on public.duplicate_check_jobs from public, anon, authenticated;
grant all on public.duplicate_check_jobs to service_role;
create index duplicate_check_jobs_ready_idx on public.duplicate_check_jobs(available_at);

-- Only server-controlled app_metadata can grant review privileges.
create function public.is_duplicate_admin() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt()->'app_metadata'->>'role', '') = 'admin';
$$;
revoke all on function public.is_duplicate_admin() from public;
grant execute on function public.is_duplicate_admin() to anon, authenticated, service_role;

create function public.protect_listing_duplicate_fields() returns trigger
language plpgsql set search_path = '' as $$
declare trusted boolean := coalesce(auth.role(),'') = 'service_role' or session_user in ('postgres','supabase_admin');
begin
  if not trusted then
    if tg_op = 'INSERT' then
      new.duplicate_status := 'unchecked'; new.duplicate_of := null;
      new.duplicate_reasons := '[]'; new.duplicate_errors := '[]';
      new.duplicate_revision := 1; new.duplicate_checked_at := null;
    elsif pg_trigger_depth()>1 and old.duplicate_of is not null and new.duplicate_of is null
      and row(new.duplicate_status,new.duplicate_reasons,new.duplicate_errors,new.duplicate_revision,new.duplicate_checked_at)
        is not distinct from row(old.duplicate_status,old.duplicate_reasons,old.duplicate_errors,old.duplicate_revision,old.duplicate_checked_at) then
      -- Permit only the FK's ON DELETE SET NULL action, never a status change.
      null;
    elsif row(new.duplicate_status,new.duplicate_of,new.duplicate_reasons,new.duplicate_errors,new.duplicate_revision,new.duplicate_checked_at)
      is distinct from row(old.duplicate_status,old.duplicate_of,old.duplicate_reasons,old.duplicate_errors,old.duplicate_revision,old.duplicate_checked_at) then
      raise exception 'Duplicate review fields can only be changed by the system' using errcode = '42501';
    end if;
  end if;
  if tg_op = 'UPDATE' and row(new.image_urls,new.make,new.model,new.year,new.color,new.mileage,new.user_id)
      is distinct from row(old.image_urls,old.make,old.model,old.year,old.color,old.mileage,old.user_id) then
    new.duplicate_revision := old.duplicate_revision + 1;
    new.duplicate_status := 'unchecked'; new.duplicate_of := null;
    new.duplicate_reasons := '[]'; new.duplicate_errors := '[]'; new.duplicate_checked_at := null;
  end if;
  return new;
end $$;
create trigger protect_listing_duplicate_fields before insert or update on public.listings
  for each row execute function public.protect_listing_duplicate_fields();

create function public.enqueue_listing_duplicate_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.duplicate_revision is distinct from old.duplicate_revision then
    insert into public.duplicate_check_jobs(listing_id,revision) values(new.id,new.duplicate_revision)
    on conflict(listing_id) do update set revision=excluded.revision, attempts=0,
      available_at=now(), leased_until=null, last_error=null;
  end if;
  return new;
end $$;
revoke all on function public.enqueue_listing_duplicate_check() from public, anon, authenticated;
create trigger enqueue_listing_duplicate_check after insert or update on public.listings
  for each row execute function public.enqueue_listing_duplicate_check();
insert into public.duplicate_check_jobs(listing_id,revision) select id,duplicate_revision from public.listings;

create function public.duplicate_phone(raw text) returns text
language sql immutable set search_path = '' as $$
  select case when digits ~ '^0[789][0-9]{9}$' then '234'||substr(digits,2)
    when digits ~ '^[789][0-9]{9}$' then '234'||digits
    when digits ~ '^00234[789][0-9]{9}$' then substr(digits,3)
    when digits ~ '^00[1-9][0-9]{7,14}$' then substr(digits,3)
    when digits ~ '^[1-9][0-9]{7,14}$' then digits else null end
  from (select regexp_replace(coalesce(raw,''),'[^0-9]','','g') digits) s;
$$;

create function public.find_similar_images(p_listing_id uuid,p_hashes text[],p_max_distance int default 8)
returns table(existing_listing_id uuid,new_hash text,distance int)
language sql stable security definer set search_path = '' as $$
  select h.listing_id,n.hash,bit_count(h.dhash # n.hash::bit(64))::int
  from unnest(p_hashes) n(hash)
  join public.listing_image_hashes h on h.listing_id <> p_listing_id
  join public.listings o on o.id=h.listing_id and o.duplicate_revision=h.revision
  join public.listings l on l.id=p_listing_id
  where (o.created_at,o.id) < (l.created_at,l.id)
    and bit_count(h.dhash) between 8 and 56
    and bit_count(n.hash::bit(64)) between 8 and 56
    and bit_count(h.dhash # n.hash::bit(64)) <= least(greatest(p_max_distance,0),8);
$$;

create function public.find_similar_listings(p_listing_id uuid,p_mileage_tolerance int default 2000)
returns table(existing_listing_id uuid,same_seller boolean,same_phone boolean)
language sql stable security definer set search_path = '' as $$
  select o.id, o.user_id=n.user_id,
    coalesce(public.duplicate_phone(coalesce(nullif(op.phone,''),od.phone)) = public.duplicate_phone(coalesce(nullif(np.phone,''),nd.phone)),false)
  from public.listings n join public.listings o on (o.created_at,o.id)<(n.created_at,n.id)
  left join public.profiles np on np.id=n.user_id
  left join public.dealers nd on nd.user_id=n.user_id
  left join public.profiles op on op.id=o.user_id
  left join public.dealers od on od.user_id=o.user_id
  where n.id=p_listing_id
    and nullif(lower(trim(o.make)),'')=nullif(lower(trim(n.make)),'')
    and nullif(lower(trim(o.model)),'')=nullif(lower(trim(n.model)),'')
    and o.year=n.year and nullif(lower(trim(o.color)),'')=nullif(lower(trim(n.color)),'')
    and abs(o.mileage::bigint-n.mileage::bigint)<=least(greatest(p_mileage_tolerance,0),2000)
    and (o.user_id=n.user_id or public.duplicate_phone(coalesce(nullif(op.phone,''),od.phone)) = public.duplicate_phone(coalesce(nullif(np.phone,''),nd.phone)));
$$;

create function public.claim_duplicate_check_jobs(p_limit int default 3)
returns setof public.duplicate_check_jobs language sql security definer set search_path = '' as $$
  update public.duplicate_check_jobs j set leased_until=now()+interval '4 minutes',attempts=attempts+1
  where j.listing_id in (select listing_id from public.duplicate_check_jobs
    where available_at<=now() and (leased_until is null or leased_until<now()) and attempts<8
    order by available_at,listing_id limit least(greatest(p_limit,1),5) for update skip locked)
  returning j.*;
$$;

-- Atomically store fingerprints, compare and persist verdict. Serializing this
-- short transaction prevents simultaneous checks from overwriting each other.
create function public.complete_duplicate_check(p_listing_id uuid,p_revision bigint,p_hashes jsonb,p_errors jsonb default '[]')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare l public.listings; r record; reasons jsonb:='[]'; verdict text:='clear';
  duplicate_id uuid; best_score int:=-1; score int; likely boolean;
  hashes text[]; strong int; weak int; best int; details boolean;
begin
  perform pg_advisory_xact_lock(48233191);
  select * into l from public.listings where id=p_listing_id for update;
  if not found or l.duplicate_revision<>p_revision then return jsonb_build_object('stale',true); end if;
  if l.duplicate_status='approved' then return jsonb_build_object('status','approved'); end if;
  if jsonb_typeof(p_hashes)<>'array' or jsonb_array_length(p_hashes)>20 or jsonb_typeof(p_errors)<>'array' then raise exception 'Invalid scan results'; end if;
  if exists(select 1 from jsonb_array_elements(p_hashes) h
      where h->>'hash' !~ '^[01]{64}$' or h->>'hash' is null or not (h->>'url'=any(coalesce(l.image_urls,'{}')))) then
    raise exception 'Scan does not match saved photos';
  end if;
  delete from public.listing_image_hashes where listing_id=l.id;
  insert into public.listing_image_hashes(listing_id,url,revision,dhash)
    select l.id,h->>'url',p_revision,(h->>'hash')::bit(64) from jsonb_array_elements(p_hashes) h;
  select coalesce(array_agg(distinct dhash::text),'{}') into hashes from public.listing_image_hashes
    where listing_id=l.id and bit_count(dhash) between 8 and 56;

  for r in
    with photos as (
      select existing_listing_id,new_hash,min(distance) distance
      from public.find_similar_images(l.id,hashes) group by existing_listing_id,new_hash
    ), photo_counts as (
      select existing_listing_id,count(*) filter(where distance<=4)::int strong,
        count(*) filter(where distance>4)::int weak,min(distance) best from photos group by existing_listing_id
    ), details as (select * from public.find_similar_listings(l.id))
    select coalesce(p.existing_listing_id,d.existing_listing_id) id,coalesce(p.strong,0) strong,
      coalesce(p.weak,0) weak,p.best,d.existing_listing_id is not null details,d.same_seller,d.same_phone
    from photo_counts p full join details d using(existing_listing_id)
    order by coalesce(p.existing_listing_id,d.existing_listing_id)
  loop
    strong:=r.strong; weak:=r.weak; best:=r.best; details:=r.details;
    if best is not null then reasons:=reasons||jsonb_build_array(jsonb_build_object('type','photos','listing_id',r.id,'strong_matches',strong,'weak_matches',weak,'best_distance',best)); end if;
    if details then reasons:=reasons||jsonb_build_array(jsonb_build_object('type','details','listing_id',r.id,'same_seller',r.same_seller,'same_phone',r.same_phone)); end if;
    -- One very close photo is sufficient when it is the only informative photo,
    -- matching the supplied Edge Function (more conservative than the PDF table).
    likely:=strong>=2 or (strong>=1 and (details or cardinality(hashes)=1));
    score:=strong*10+weak*3+case when details then 5 else 0 end;
    if likely then score:=score+100000; verdict:='likely_duplicate';
    elsif verdict='clear' then verdict:='possible_duplicate'; end if;
    if score>best_score then best_score:=score; duplicate_id:=r.id; end if;
  end loop;

  -- A partial/failed scan must not silently clear a listing.
  if verdict<>'likely_duplicate' and (jsonb_array_length(p_errors)>0 or
      (select count(distinct h->>'url') from jsonb_array_elements(p_hashes) h)<>cardinality(coalesce(l.image_urls,'{}')) or cardinality(coalesce(l.image_urls,'{}'))=0) then
    verdict:='unchecked';
  end if;
  update public.listings set duplicate_status=verdict,duplicate_of=duplicate_id,duplicate_reasons=reasons,
    duplicate_errors=p_errors,duplicate_checked_at=now() where id=l.id;
  if verdict='unchecked' then
    update public.duplicate_check_jobs set available_at=now()+interval '5 minutes',leased_until=null,last_error='Some photos could not be checked' where listing_id=l.id and revision=p_revision;
  else delete from public.duplicate_check_jobs where listing_id=l.id and revision=p_revision;
  end if;

  -- If an older listing finished later, recheck newer candidates that may have
  -- missed its fingerprints. The canonical earlier listing stays visible.
  insert into public.duplicate_check_jobs(listing_id,revision)
    select distinct n.id,n.duplicate_revision from public.listings n
    join public.listing_image_hashes h on h.listing_id=n.id and h.revision=n.duplicate_revision
    join public.listing_image_hashes mine on mine.listing_id=l.id
    where (n.created_at,n.id)>(l.created_at,l.id) and n.duplicate_status in ('clear','possible_duplicate')
      and bit_count(h.dhash) between 8 and 56 and bit_count(mine.dhash) between 8 and 56
      and bit_count(h.dhash # mine.dhash)<=8
    on conflict(listing_id) do nothing;
  return jsonb_build_object('status',verdict,'duplicate_of',duplicate_id,'reasons',reasons,'images_failed',p_errors,
    'images_checked',jsonb_array_length(p_hashes));
end $$;

-- Private review functions rather than an admin-wide public listing policy:
-- public search must still hide likely duplicates even for signed-in users.
create function public.duplicate_review_queue()
returns setof public.listings language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_duplicate_admin() then raise exception 'Admin access required' using errcode='42501'; end if;
  return query select * from public.listings where duplicate_status in ('possible_duplicate','likely_duplicate','unchecked')
    order by created_at desc limit 200;
end $$;
create function public.approve_duplicate_listing(p_listing_id uuid,p_revision bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_duplicate_admin() and coalesce(auth.role(),'')<>'service_role' then raise exception 'Admin access required' using errcode='42501'; end if;
  -- The protected write is performed through the trusted service function;
  -- authenticated admins approve through the Edge Function, never directly.
  if coalesce(auth.role(),'')<>'service_role' then raise exception 'Use the review service' using errcode='42501'; end if;
  update public.listings set duplicate_status='approved' where id=p_listing_id and duplicate_revision=p_revision;
  if not found then raise exception 'Listing changed; refresh the review'; end if;
  delete from public.duplicate_check_jobs where listing_id=p_listing_id;
end $$;

create policy "Hide listings awaiting duplicate review" on public.listings as restrictive for select to anon,authenticated
  using (duplicate_status in ('clear','possible_duplicate','approved') or user_id=auth.uid());

create or replace function public.marketplace_stats() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('vehicles',(select count(*) from public.listings where duplicate_status in ('clear','possible_duplicate','approved')),
    'dealers',(select count(distinct user_id) from public.dealers),
    'categories',coalesce((select jsonb_object_agg(vehicle_type,total) from
      (select lower(trim(type)) vehicle_type,count(*) total from public.listings
        where type is not null and duplicate_status in ('clear','possible_duplicate','approved') group by lower(trim(type))) c),'{}'::jsonb));
$$;

revoke all on function public.protect_listing_duplicate_fields() from public,anon,authenticated;
revoke all on function public.duplicate_phone(text) from public,anon,authenticated;
revoke all on function public.find_similar_images(uuid,text[],int) from public,anon,authenticated;
revoke all on function public.find_similar_listings(uuid,int) from public,anon,authenticated;
revoke all on function public.claim_duplicate_check_jobs(int) from public,anon,authenticated;
revoke all on function public.complete_duplicate_check(uuid,bigint,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.duplicate_review_queue() from public,anon;
revoke all on function public.approve_duplicate_listing(uuid,bigint) from public,anon,authenticated;
grant execute on function public.duplicate_phone(text), public.find_similar_images(uuid,text[],int),
  public.find_similar_listings(uuid,int),public.claim_duplicate_check_jobs(int),
  public.complete_duplicate_check(uuid,bigint,jsonb,jsonb),public.approve_duplicate_listing(uuid,bigint) to service_role;
grant execute on function public.duplicate_review_queue() to authenticated,service_role;
commit;
