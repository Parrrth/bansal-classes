-- One superadmin per institute, a separate platform team, and institutes that can be deleted.
-- Run this once in Supabase → SQL Editor BEFORE deploying the matching app version. The version that is
-- live now keeps working with it. Safe to run again. It deletes nothing.

BEGIN;

-- 1. Admins with an emailed temporary password must replace it before anything opens
ALTER TABLE public.admins ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false;

-- 2. One superadmin per institute
DO $$
DECLARE extra text;
BEGIN
  SELECT string_agg(format('%s: %s', t.name, a.emails), '; ') INTO extra
  FROM (SELECT tenant_id, string_agg(COALESCE(email, name, id::text), ', ') AS emails
        FROM public.admins WHERE role = 'superadmin' GROUP BY tenant_id HAVING count(*) > 1) a
  JOIN public.tenant_settings t ON t.id = a.tenant_id;
  IF extra IS NOT NULL THEN
    RAISE EXCEPTION 'Nothing was changed. These institutes have more than one superadmin: %', extra
      USING HINT = 'Decide who stays. For each of the others run: UPDATE public.admins SET role = ''owner_admin'' WHERE email = ''their email''; then run this file again.';
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS admins_one_superadmin_per_tenant ON public.admins (tenant_id) WHERE role = 'superadmin';

-- 3. The platform team (us). Only they create institutes and superadmins. The website can read this
--    list but never change it. It starts with the superadmin of the oldest institute.
CREATE TABLE IF NOT EXISTS public.platform_owners (
  admin_id uuid PRIMARY KEY REFERENCES public.admins(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.platform_owners ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_owners FROM anon, authenticated, service_role;
GRANT SELECT ON public.platform_owners TO service_role;
INSERT INTO public.platform_owners (admin_id)
SELECT a.id FROM public.admins a JOIN public.tenant_settings t ON t.id = a.tenant_id
WHERE a.role = 'superadmin' AND NOT EXISTS (SELECT 1 FROM public.platform_owners)
ORDER BY t.created_at LIMIT 1;

-- 4. Admin accounts change only through the app's server, which checks who may do what.
--    From the browser, nobody can raise their own role or lift a suspension.
DROP POLICY IF EXISTS admins_no_direct_insert ON public.admins;
DROP POLICY IF EXISTS admins_no_direct_update ON public.admins;
DROP POLICY IF EXISTS admins_no_direct_delete ON public.admins;
CREATE POLICY admins_no_direct_insert ON public.admins AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (false);
CREATE POLICY admins_no_direct_update ON public.admins AS RESTRICTIVE FOR UPDATE TO authenticated USING (false);
CREATE POLICY admins_no_direct_delete ON public.admins AS RESTRICTIVE FOR DELETE TO authenticated USING (false);

-- 5. A suspended admin belongs to no institute, so an open browser tab stops working at once
CREATE OR REPLACE FUNCTION public.current_tenant_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE(
    (SELECT a.tenant_id FROM public.admins   a WHERE a.auth_user_id = auth.uid() AND a.is_active LIMIT 1),
    (SELECT s.tenant_id FROM public.students s WHERE s.auth_user_id = auth.uid() LIMIT 1)
  )
$$;
UPDATE public.admins SET permissions = (SELECT COALESCE(jsonb_object_agg(k, false), '{}') FROM jsonb_object_keys(permissions) k)
WHERE NOT is_active;

-- 6. Deleting. An institute takes everything it owns with it. An admin leaves their records behind
--    (payments, exams, the activity log), only without the name. Anything else stays protected.
DO $$
DECLARE
  fk record;
  want "char";
BEGIN
  FOR fk IN
    SELECT c.oid, c.conname, c.conrelid::regclass AS tbl, c.confrelid, c.confdeltype, a.attnotnull, pg_get_constraintdef(c.oid) AS def
    FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
    WHERE c.contype = 'f' AND cardinality(c.conkey) = 1 AND c.conrelid <> 'public.platform_owners'::regclass
      AND c.connamespace = 'public'::regnamespace
  LOOP
    want := CASE
      WHEN fk.confrelid = 'public.tenant_settings'::regclass THEN 'c'
      WHEN fk.confrelid = 'public.admins'::regclass AND NOT fk.attnotnull THEN 'n'
      WHEN fk.confdeltype = 'r' THEN 'a'  -- same protection, but lets a whole institute go in one step
      ELSE fk.confdeltype END;
    CONTINUE WHEN want = fk.confdeltype;
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', fk.tbl, fk.conname);
    EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I %s', fk.tbl, fk.conname, regexp_replace(
      regexp_replace(fk.def, ' ON DELETE (CASCADE|RESTRICT|SET NULL|SET DEFAULT)', ''),
      '(REFERENCES [^(]+\([^)]+\))',
      '\1' || CASE want WHEN 'c' THEN ' ON DELETE CASCADE' WHEN 'n' THEN ' ON DELETE SET NULL' ELSE '' END));
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.before_institute_delete() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.platform_owners p JOIN public.admins a ON a.id = p.admin_id WHERE a.tenant_id = OLD.id) THEN
    RAISE EXCEPTION 'This institute holds the platform team''s own login, so it cannot be deleted.';
  END IF;
  -- Older rows saved without an institute would be left behind and block the deletion
  UPDATE public.announcement_reads r SET tenant_id = OLD.id
    FROM public.students s WHERE s.id = r.student_id AND s.tenant_id = OLD.id AND r.tenant_id IS NULL;
  UPDATE public.fee_payment_logs l SET tenant_id = OLD.id
    FROM public.fee_installments f WHERE f.id = l.fee_installment_id AND f.tenant_id = OLD.id AND l.tenant_id IS NULL;
  UPDATE public.fee_templates t SET tenant_id = OLD.id
    FROM public.batches b WHERE b.id = t.batch_id AND b.tenant_id = OLD.id AND t.tenant_id IS NULL;
  UPDATE public.fee_template_installments i SET tenant_id = OLD.id
    FROM public.fee_templates t WHERE t.id = i.template_id AND t.tenant_id = OLD.id AND i.tenant_id IS NULL;
  IF to_regclass('public.timetable') IS NOT NULL THEN
    DELETE FROM public.timetable t USING public.batches b WHERE b.id = t.batch_id AND b.tenant_id = OLD.id;
  END IF;
  RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS before_institute_delete ON public.tenant_settings;
CREATE TRIGGER before_institute_delete BEFORE DELETE ON public.tenant_settings
  FOR EACH ROW EXECUTE FUNCTION public.before_institute_delete();

-- A deleted admin or student leaves no login behind, so their email address can be used again
CREATE OR REPLACE FUNCTION public.delete_unused_login() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF OLD.auth_user_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.admins a WHERE a.auth_user_id = OLD.auth_user_id)
     AND NOT EXISTS (SELECT 1 FROM public.students s WHERE s.auth_user_id = OLD.auth_user_id) THEN
    BEGIN
      DELETE FROM auth.users WHERE id = OLD.auth_user_id;
    EXCEPTION WHEN insufficient_privilege OR foreign_key_violation THEN
      RAISE WARNING 'Login % was not removed: %', OLD.auth_user_id, SQLERRM;
    END;
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS delete_unused_login ON public.admins;
DROP TRIGGER IF EXISTS delete_unused_login ON public.students;
CREATE TRIGGER delete_unused_login AFTER DELETE ON public.admins   FOR EACH ROW EXECUTE FUNCTION public.delete_unused_login();
CREATE TRIGGER delete_unused_login AFTER DELETE ON public.students FOR EACH ROW EXECUTE FUNCTION public.delete_unused_login();
REVOKE ALL ON FUNCTION public.before_institute_delete(), public.delete_unused_login() FROM PUBLIC;

NOTIFY pgrst, 'reload schema';
COMMIT;

-- Check: every institute, its superadmin, and who is on the platform team. Exactly the right person
-- should say true. "none" means the institute still needs a superadmin (Institutes page).
SELECT t.name AS institute, t.slug, COALESCE(a.email, 'none') AS superadmin,
       EXISTS (SELECT 1 FROM public.platform_owners p WHERE p.admin_id = a.id) AS platform_team
FROM public.tenant_settings t LEFT JOIN public.admins a ON a.tenant_id = t.id AND a.role = 'superadmin'
ORDER BY t.created_at;
