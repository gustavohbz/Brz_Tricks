CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid()
      AND _user_id = auth.uid()
      AND role = _role
  )
$$;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

DROP POLICY IF EXISTS "Read active product photos or admin" ON storage.objects;
CREATE POLICY "Read own product photos"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'product-photos'
  AND owner_id = (select auth.uid()::text)
  AND (storage.foldername(name))[1] = (select auth.uid()::text)
);

DROP POLICY IF EXISTS "Upload own product photos" ON storage.objects;
CREATE POLICY "Upload own product photos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'product-photos'
  AND owner_id = (select auth.uid()::text)
  AND (storage.foldername(name))[1] = (select auth.uid()::text)
  AND name ~ ('^' || (select auth.uid()::text) || '/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$')
  AND NOT EXISTS (
    SELECT 1
    FROM public.products p
    WHERE p.id::text = (storage.foldername(storage.objects.name))[2]
      AND p.user_id <> (select auth.uid())
  )
);