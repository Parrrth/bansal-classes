-- Tenant isolation: a signed-in admin or student can only reach rows of their own institute.
-- Deploy the matching app version first, then run this once in Supabase → SQL Editor.
-- Safe to run again. It deletes nothing.
--
-- How it works: existing policies stay as they are. A RESTRICTIVE policy is added on top, which
-- can only take access away, so it closes cross-institute access whatever the older policies allow.
-- The app's server routes use the service role, which skips these policies and checks the
-- institute itself.

BEGIN;

-- 1. Which institute does the signed-in user belong to?
--    SECURITY DEFINER, so policies on admins/students can use it without calling themselves.
CREATE OR REPLACE FUNCTION public.current_tenant_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE(
    (SELECT a.tenant_id FROM public.admins   a WHERE a.auth_user_id = auth.uid() LIMIT 1),
    (SELECT s.tenant_id FROM public.students s WHERE s.auth_user_id = auth.uid() LIMIT 1)
  )
$$;

-- The platform superadmin has no institute of its own and works across all of them.
CREATE OR REPLACE FUNCTION public.is_platform_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admins a
    WHERE a.auth_user_id = auth.uid() AND a.role::text = 'superadmin' AND a.tenant_id IS NULL
      AND a.is_active IS NOT FALSE
  )
$$;

REVOKE ALL ON FUNCTION public.current_tenant_id(), public.is_platform_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_tenant_id(), public.is_platform_admin() TO authenticated, service_role;

-- 2. Every table that has a tenant_id column
DO $$
DECLARE
  t record;
  rule constant text := 'tenant_id = (SELECT public.current_tenant_id()) OR (SELECT public.is_platform_admin())';
BEGIN
  FOR t IN
    SELECT c.oid, c.relname, c.relrowsecurity
    FROM pg_class c
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped
    WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON public.%I', t.relname);
    EXECUTE format('CREATE POLICY tenant_isolation ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (%s) WITH CHECK (%s)',
      t.relname, rule, rule);

    -- Row security was off: anyone signed in could read everything. Turn it on and keep the
    -- access people already had, now limited to their own institute by the policy above.
    IF NOT t.relrowsecurity THEN
      RAISE NOTICE 'Row security was OFF on %, now on', t.relname;
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.relname);
      EXECUTE format('DROP POLICY IF EXISTS tenant_members ON public.%I', t.relname);
      EXECUTE format('CREATE POLICY tenant_members ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)', t.relname);
    END IF;

    -- New rows saved from the browser get the signed-in user's institute if none is given
    IF NOT EXISTS (SELECT 1 FROM pg_attrdef d JOIN pg_attribute a ON a.attrelid = d.adrelid AND a.attnum = d.adnum
                   WHERE d.adrelid = t.oid AND a.attname = 'tenant_id') THEN
      EXECUTE format('ALTER TABLE public.%I ALTER COLUMN tenant_id SET DEFAULT public.current_tenant_id()', t.relname);
    END IF;

    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (tenant_id)', t.relname || '_tenant_id_idx', t.relname);
  END LOOP;
END $$;

-- 3. Settings: signed-in users only see and change their own institute's row
DROP POLICY IF EXISTS tenant_isolation ON public.tenant_settings;
CREATE POLICY tenant_isolation ON public.tenant_settings AS RESTRICTIVE FOR ALL TO authenticated
  USING (id = (SELECT public.current_tenant_id()) OR (SELECT public.is_platform_admin()))
  WITH CHECK (id = (SELECT public.current_tenant_id()) OR (SELECT public.is_platform_admin()));

-- 4. Views ignore row security unless told otherwise
DO $$
BEGIN
  IF to_regclass('public.admission_open_batches') IS NOT NULL THEN
    ALTER VIEW public.admission_open_batches SET (security_invoker = true);
  END IF;
END $$;

-- 5. Subject codes only have to be unique inside one institute
ALTER TABLE public.subjects DROP CONSTRAINT IF EXISTS subjects_code_key;
CREATE UNIQUE INDEX IF NOT EXISTS subjects_tenant_code_key ON public.subjects (tenant_id, code);

COMMIT;

-- Check: lists tables that still lack the policy or have row security off. Expect only the old
-- "timetable" table (unused, no tenant_id), and tenant_settings if its row security is off.
SELECT c.relname AS table_name, c.relrowsecurity AS row_security_on,
       EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polname = 'tenant_isolation') AS isolated
FROM pg_class c
WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
  AND NOT (c.relrowsecurity AND EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polname = 'tenant_isolation'));
