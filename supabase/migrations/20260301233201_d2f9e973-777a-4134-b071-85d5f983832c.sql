-- Add video_urls column to listings
ALTER TABLE public.listings ADD COLUMN video_urls TEXT[] DEFAULT '{}';
-- Storage bucket for vehicle videos
INSERT INTO storage.buckets (id, name, public, file_size_limit) VALUES ('vehicle-videos', 'vehicle-videos', true, 104857600);
CREATE POLICY "Anyone can view vehicle videos" ON storage.objects FOR SELECT USING (bucket_id = 'vehicle-videos');
CREATE POLICY "Auth users can upload vehicle videos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'vehicle-videos' AND auth.role() = 'authenticated');
CREATE POLICY "Users can delete own vehicle videos" ON storage.objects FOR DELETE USING (bucket_id = 'vehicle-videos' AND auth.uid()::text = (storage.foldername(name))[1]);
