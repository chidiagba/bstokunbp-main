-- Drop all existing restrictive policies and recreate as permissive

-- DEALERS
DROP POLICY IF EXISTS "Anyone can view dealers" ON public.dealers;
DROP POLICY IF EXISTS "Auth users can create dealer" ON public.dealers;
DROP POLICY IF EXISTS "Dealers can update own profile" ON public.dealers;
CREATE POLICY "Anyone can view dealers" ON public.dealers AS PERMISSIVE FOR SELECT TO public USING (true);
CREATE POLICY "Auth users can create dealer" ON public.dealers AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Dealers can update own profile" ON public.dealers AS PERMISSIVE FOR UPDATE TO authenticated USING (auth.uid() = user_id);
-- LISTINGS
DROP POLICY IF EXISTS "Anyone can view listings" ON public.listings;
DROP POLICY IF EXISTS "Auth users can create listings" ON public.listings;
DROP POLICY IF EXISTS "Users can update own listings" ON public.listings;
DROP POLICY IF EXISTS "Users can delete own listings" ON public.listings;
CREATE POLICY "Anyone can view listings" ON public.listings AS PERMISSIVE FOR SELECT TO public USING (true);
CREATE POLICY "Auth users can create listings" ON public.listings AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own listings" ON public.listings AS PERMISSIVE FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own listings" ON public.listings AS PERMISSIVE FOR DELETE TO authenticated USING (auth.uid() = user_id);
-- PROFILES
DROP POLICY IF EXISTS "Anyone can view profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Anyone can view profiles" ON public.profiles AS PERMISSIVE FOR SELECT TO public USING (true);
CREATE POLICY "Users can insert own profile" ON public.profiles AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated USING (auth.uid() = id);
-- REVIEWS
DROP POLICY IF EXISTS "Anyone can view reviews" ON public.reviews;
DROP POLICY IF EXISTS "Auth users can insert reviews" ON public.reviews;
DROP POLICY IF EXISTS "Users can update own reviews" ON public.reviews;
DROP POLICY IF EXISTS "Users can delete own reviews" ON public.reviews;
CREATE POLICY "Anyone can view reviews" ON public.reviews AS PERMISSIVE FOR SELECT TO public USING (true);
CREATE POLICY "Auth users can insert reviews" ON public.reviews AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (auth.uid() = reviewer_id);
CREATE POLICY "Users can update own reviews" ON public.reviews AS PERMISSIVE FOR UPDATE TO authenticated USING (auth.uid() = reviewer_id);
CREATE POLICY "Users can delete own reviews" ON public.reviews AS PERMISSIVE FOR DELETE TO authenticated USING (auth.uid() = reviewer_id);
