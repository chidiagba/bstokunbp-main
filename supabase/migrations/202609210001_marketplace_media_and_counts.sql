-- Public aggregate counts are independent of per-user feed filters and API row limits.
CREATE OR REPLACE FUNCTION public.marketplace_stats()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'vehicles', (SELECT count(*) FROM public.listings),
    'dealers', (SELECT count(DISTINCT user_id) FROM public.dealers),
    'categories', COALESCE((SELECT jsonb_object_agg(vehicle_type, total) FROM
      (SELECT lower(trim(type)) AS vehicle_type, count(*) AS total
       FROM public.listings WHERE type IS NOT NULL GROUP BY lower(trim(type))) counts), '{}'::jsonb)
  );
$$;
REVOKE ALL ON FUNCTION public.marketplace_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.marketplace_stats() TO anon, authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('vehicle-images', 'vehicle-images', true, 10485760,
   ARRAY['image/jpeg','image/png','image/webp','image/heic','image/heif','image/gif']),
  ('vehicle-videos', 'vehicle-videos', true, 104857600,
   ARRAY['video/mp4','video/quicktime','video/x-m4v','video/webm','video/3gpp'])
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Auth users can upload vehicle images" ON storage.objects;
DROP POLICY IF EXISTS "Auth users can upload vehicle videos" ON storage.objects;
CREATE POLICY "Auth users can upload vehicle images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'vehicle-images' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Auth users can upload vehicle videos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'vehicle-videos' AND (storage.foldername(name))[1] = auth.uid()::text);
