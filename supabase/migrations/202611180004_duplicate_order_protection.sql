-- Canonical ordering must be server-controlled so a seller cannot backdate
-- a copied listing to make it appear to be the original.
begin;
create or replace function public.protect_listing_duplicate_fields() returns trigger
language plpgsql set search_path = '' as $$
declare trusted boolean := coalesce(auth.role(),'') = 'service_role' or session_user in ('postgres','supabase_admin');
begin
  if not trusted then
    if tg_op = 'INSERT' then
      new.created_at := now();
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
  if not trusted and tg_op = 'UPDATE' then
    new.created_at := old.created_at;
  end if;
  if tg_op = 'UPDATE' and row(new.image_urls,new.make,new.model,new.year,new.color,new.mileage,new.user_id)
      is distinct from row(old.image_urls,old.make,old.model,old.year,old.color,old.mileage,old.user_id) then
    new.duplicate_revision := old.duplicate_revision + 1;
    new.duplicate_status := 'unchecked'; new.duplicate_of := null;
    new.duplicate_reasons := '[]'; new.duplicate_errors := '[]'; new.duplicate_checked_at := null;
  end if;
  return new;
end $$;
commit;
