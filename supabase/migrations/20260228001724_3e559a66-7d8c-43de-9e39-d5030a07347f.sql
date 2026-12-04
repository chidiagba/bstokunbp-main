-- Drop restrictive policies and recreate as permissive for reviews
DROP POLICY IF EXISTS "Anyone can view reviews" ON public.reviews;
CREATE POLICY "Anyone can view reviews" ON public.reviews FOR SELECT USING (true);
DROP POLICY IF EXISTS "Auth users can insert reviews" ON public.reviews;
CREATE POLICY "Auth users can insert reviews" ON public.reviews FOR INSERT WITH CHECK (auth.uid() = reviewer_id);
DROP POLICY IF EXISTS "Users can delete own reviews" ON public.reviews;
CREATE POLICY "Users can delete own reviews" ON public.reviews FOR DELETE USING (auth.uid() = reviewer_id);
DROP POLICY IF EXISTS "Users can update own reviews" ON public.reviews;
CREATE POLICY "Users can update own reviews" ON public.reviews FOR UPDATE USING (auth.uid() = reviewer_id);
-- Drop restrictive policies and recreate as permissive for dealers
DROP POLICY IF EXISTS "Anyone can view dealers" ON public.dealers;
CREATE POLICY "Anyone can view dealers" ON public.dealers FOR SELECT USING (true);
DROP POLICY IF EXISTS "Auth users can create dealer" ON public.dealers;
CREATE POLICY "Auth users can create dealer" ON public.dealers FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Dealers can update own profile" ON public.dealers;
CREATE POLICY "Dealers can update own profile" ON public.dealers FOR UPDATE USING (auth.uid() = user_id);
-- Drop restrictive policies and recreate as permissive for profiles
DROP POLICY IF EXISTS "Anyone can view profiles" ON public.profiles;
CREATE POLICY "Anyone can view profiles" ON public.profiles FOR SELECT USING (true);
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
