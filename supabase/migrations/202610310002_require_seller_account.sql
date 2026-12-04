-- Anonymous Supabase sessions also use the authenticated role. Require a
-- permanent account as an additional restriction on existing ownership policies.
begin;
create policy "Permanent account required to publish vehicles"
  on public.listings as restrictive for insert to authenticated
  with check (auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous', 'false') = 'false');
create policy "Permanent account required to edit vehicles"
  on public.listings as restrictive for update to authenticated
  using (auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous', 'false') = 'false')
  with check (auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous', 'false') = 'false');
create policy "Permanent account required for vehicle media"
  on storage.objects as restrictive for insert to authenticated
  with check (bucket_id not in ('vehicle-images', 'vehicle-videos') or
    (auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous', 'false') = 'false'));
create policy "Permanent account required to replace vehicle media"
  on storage.objects as restrictive for update to authenticated
  using (bucket_id not in ('vehicle-images', 'vehicle-videos') or
    (auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous', 'false') = 'false'))
  with check (bucket_id not in ('vehicle-images', 'vehicle-videos') or
    (auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous', 'false') = 'false'));
commit;
