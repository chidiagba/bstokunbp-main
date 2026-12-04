-- Fix reviews table: drop restrictive SELECT, create permissive SELECT
DROP POLICY IF EXISTS "Anyone can view reviews" ON public.reviews;
CREATE POLICY "Anyone can view reviews" ON public.reviews FOR SELECT USING (true);
-- Fix dealers table: drop restrictive SELECT, create permissive SELECT
DROP POLICY IF EXISTS "Anyone can view dealers" ON public.dealers;
CREATE POLICY "Anyone can view dealers" ON public.dealers FOR SELECT USING (true);
-- Fix profiles table: drop restrictive SELECT, create permissive SELECT
DROP POLICY IF EXISTS "Anyone can view profiles" ON public.profiles;
CREATE POLICY "Anyone can view profiles" ON public.profiles FOR SELECT USING (true);
-- Fix listings table: drop restrictive SELECT, create permissive SELECT
DROP POLICY IF EXISTS "Anyone can view listings" ON public.listings;
CREATE POLICY "Anyone can view listings" ON public.listings FOR SELECT USING (true);
-- Fix reviews INSERT: drop restrictive, create permissive
DROP POLICY IF EXISTS "Auth users can insert reviews" ON public.reviews;
CREATE POLICY "Auth users can insert reviews" ON public.reviews FOR INSERT WITH CHECK (auth.uid() = reviewer_id);
-- Fix reviews UPDATE: drop restrictive, create permissive
DROP POLICY IF EXISTS "Users can update own reviews" ON public.reviews;
CREATE POLICY "Users can update own reviews" ON public.reviews FOR UPDATE USING (auth.uid() = reviewer_id);
-- Fix reviews DELETE: drop restrictive, create permissive
DROP POLICY IF EXISTS "Users can delete own reviews" ON public.reviews;
CREATE POLICY "Users can delete own reviews" ON public.reviews FOR DELETE USING (auth.uid() = reviewer_id);
-- Fix dealers INSERT
DROP POLICY IF EXISTS "Auth users can create dealer" ON public.dealers;
CREATE POLICY "Auth users can create dealer" ON public.dealers FOR INSERT WITH CHECK (auth.uid() = user_id);
-- Fix dealers UPDATE
DROP POLICY IF EXISTS "Dealers can update own profile" ON public.dealers;
CREATE POLICY "Dealers can update own profile" ON public.dealers FOR UPDATE USING (auth.uid() = user_id);
-- Fix profiles INSERT
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
-- Fix profiles UPDATE
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
-- Fix listings INSERT
DROP POLICY IF EXISTS "Auth users can create listings" ON public.listings;
CREATE POLICY "Auth users can create listings" ON public.listings FOR INSERT WITH CHECK (auth.uid() = user_id);
-- Fix listings UPDATE
DROP POLICY IF EXISTS "Users can update own listings" ON public.listings;
CREATE POLICY "Users can update own listings" ON public.listings FOR UPDATE USING (auth.uid() = user_id);
-- Fix listings DELETE
DROP POLICY IF EXISTS "Users can delete own listings" ON public.listings;
CREATE POLICY "Users can delete own listings" ON public.listings FOR DELETE USING (auth.uid() = user_id);
