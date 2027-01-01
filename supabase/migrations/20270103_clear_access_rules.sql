-- Replaces about 150 old, overlapping access rules with one short list.
-- Run once in Supabase → SQL Editor, before or after deploying. Safe to run again. It changes no data.
--
-- Why: when several rules cover a table, the widest one wins. Some let any signed-in student read their
-- classmates and the applications, change their own fees, or delete files of any institute.
--
-- Afterwards, for people using the database directly from a browser:
--   Student            reads their own records and what is published to them, files a grievance,
--                      edits their own contact details and photo
--   Admin              reads their own institute, changes only what their permissions allow
--   Everything else    goes through the app's server, which has its own checks
-- "tenant_isolation" (20261227) stays in place on top: nobody ever reaches another institute.

BEGIN;

-- 1. Who is asking? These run with full rights so that rules do not trigger each other.

-- True for an active admin. With a permission name, only if the admin has that permission.
-- The defaults per role repeat ROLE_DEFAULT_PERMISSIONS in lib/rbac.ts: change both together.
CREATE OR REPLACE FUNCTION public.admin_can(permission text DEFAULT NULL) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admins a
    WHERE a.auth_user_id = auth.uid() AND a.is_active AND NOT a.must_change_password
      AND (permission IS NULL OR CASE
        WHEN a.permissions ? permission THEN a.permissions -> permission = 'true'::jsonb
        WHEN a.role::text IN ('superadmin', 'owner_admin') THEN true
        WHEN a.role::text = 'ops_admin' THEN permission IN ('can_manage_students', 'can_manage_fees', 'can_manage_exams',
          'can_manage_attendance', 'can_manage_timetable', 'can_manage_resources', 'can_manage_announcements')
        WHEN a.role::text = 'content_admin' THEN permission IN ('can_edit_cms', 'can_publish_cms', 'can_manage_announcements')
        ELSE false END)
  )
$$;

CREATE OR REPLACE FUNCTION public.current_student_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT s.id FROM public.students s
  WHERE s.auth_user_id = auth.uid() AND s.account_status = 'ACTIVE' AND s.is_login_enabled LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.current_student_batch_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT s.batch_id FROM public.students s WHERE s.id = public.current_student_id()
$$;

-- 2. Remove the old rules. The institute separation and "no direct changes to admins" rules stay.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.polname, p.polrelid::regclass AS tbl FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid
    WHERE c.relnamespace = 'public'::regnamespace AND p.polpermissive
  LOOP
    EXECUTE format('DROP POLICY %I ON %s', r.polname, r.tbl);
  END LOOP;
END $$;

-- 3. Admins read their institute. Tables not listed here are only used by the server.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['admins', 'announcements', 'attendance', 'batches', 'enquiries', 'exam_subjects', 'exams',
    'fee_installments', 'fee_template_installments', 'fee_templates', 'grievances', 'guardians', 'marks',
    'resource_folders', 'resources', 'students', 'subjects', 'timetables']
  LOOP
    EXECUTE format('CREATE POLICY admins_read ON public.%I FOR SELECT TO authenticated USING ((SELECT public.admin_can()))', t);
  END LOOP;
END $$;
-- Also an admin who still has to choose a password, or whose permissions are being loaded
CREATE POLICY own_row_read ON public.admins FOR SELECT TO authenticated USING (auth_user_id = (SELECT auth.uid()));
CREATE POLICY tenant_settings_read_own ON public.tenant_settings FOR SELECT TO authenticated
  USING (id = (SELECT public.current_tenant_id()));

-- 4. The few things admin pages save directly, each with its permission
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('students', 'can_manage_students'), ('batches', 'can_manage_students'), ('grievances', 'can_manage_students'),
    ('enquiries', 'can_manage_students'), ('exams', 'can_manage_exams'),
    ('fee_templates', 'can_manage_fees'), ('fee_template_installments', 'can_manage_fees')) v(tbl, permission)
  LOOP
    EXECUTE format('CREATE POLICY admins_write ON public.%I FOR ALL TO authenticated USING ((SELECT public.admin_can(%L))) WITH CHECK ((SELECT public.admin_can(%L)))',
      r.tbl, r.permission, r.permission);
  END LOOP;
END $$;

-- 5. Students: their own records
CREATE POLICY own_row_read   ON public.students FOR SELECT TO authenticated USING (auth_user_id = (SELECT auth.uid()));
CREATE POLICY own_row_update ON public.students FOR UPDATE TO authenticated
  USING (id = (SELECT public.current_student_id())) WITH CHECK (id = (SELECT public.current_student_id()));
CREATE POLICY own_read ON public.attendance         FOR SELECT TO authenticated USING (student_id = (SELECT public.current_student_id()));
CREATE POLICY own_read ON public.marks              FOR SELECT TO authenticated USING (student_id = (SELECT public.current_student_id()));
CREATE POLICY own_read ON public.fee_installments   FOR SELECT TO authenticated USING (student_id = (SELECT public.current_student_id()));
CREATE POLICY own_read ON public.announcement_reads FOR SELECT TO authenticated USING (student_id = (SELECT public.current_student_id()));
CREATE POLICY own_read ON public.grievances         FOR SELECT TO authenticated USING (student_id = (SELECT public.current_student_id()));
CREATE POLICY own_add  ON public.grievances         FOR INSERT TO authenticated
  WITH CHECK (student_id = (SELECT public.current_student_id()) AND status = 'open' AND admin_reply IS NULL AND admin_replied_at IS NULL);
CREATE POLICY own_read ON public.guardians FOR SELECT TO authenticated
  USING (id IN (SELECT s.guardian_id FROM public.students s WHERE s.id = (SELECT public.current_student_id())));

-- 6. Students: what is meant for them
CREATE POLICY own_batch_read ON public.batches    FOR SELECT TO authenticated USING (id = (SELECT public.current_student_batch_id()));
CREATE POLICY own_batch_read ON public.exams      FOR SELECT TO authenticated USING (batch_id = (SELECT public.current_student_batch_id()));
CREATE POLICY own_batch_read ON public.timetables FOR SELECT TO authenticated USING (batch_id = (SELECT public.current_student_batch_id()));
CREATE POLICY own_batch_read ON public.exam_subjects FOR SELECT TO authenticated
  USING (exam_id IN (SELECT e.id FROM public.exams e WHERE e.batch_id = (SELECT public.current_student_batch_id())));
CREATE POLICY students_read  ON public.subjects   FOR SELECT TO authenticated USING ((SELECT public.current_student_id()) IS NOT NULL);
CREATE POLICY students_read  ON public.resources  FOR SELECT TO authenticated
  USING ((SELECT public.current_student_id()) IS NOT NULL AND (batch_id IS NULL OR batch_id = (SELECT public.current_student_batch_id())));
CREATE POLICY students_read  ON public.announcements FOR SELECT TO authenticated
  USING ((SELECT public.current_student_id()) IS NOT NULL
    AND is_draft IS NOT TRUE AND (target_role IS NULL OR target_role IN ('all', 'student'))
    AND (target_batch_id IS NULL OR target_batch_id = (SELECT public.current_student_batch_id()))
    AND (publish_at IS NULL OR publish_at <= now()) AND (expires_at IS NULL OR expires_at > now()));

-- 7. A student edits contact details and photo, never their batch, login, status or anything else.
--    Rules work on whole rows, so this needs a trigger. The app's server is not affected.
CREATE OR REPLACE FUNCTION public.limit_student_self_edit() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE editable constant text[] := ARRAY['phone', 'email', 'address', 'profile_image_url', 'updated_at'];
BEGIN
  IF current_user = 'authenticated' AND NOT public.admin_can()
     AND (to_jsonb(NEW) - editable) IS DISTINCT FROM (to_jsonb(OLD) - editable) THEN
    RAISE EXCEPTION 'You can only change your contact details and photo.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS zz_limit_student_self_edit ON public.students;
CREATE TRIGGER zz_limit_student_self_edit BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.limit_student_self_edit();

-- 8. Functions with full rights: only for people who are signed in
DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS fn FROM pg_proc p
           WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef AND p.prorettype <> 'trigger'::regtype
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', f.fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', f.fn);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;

-- 9. Uploaded files. The app's server handles everything except these two.
BEGIN;
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.polname FROM pg_policy p
    WHERE p.polrelid = 'storage.objects'::regclass
      AND concat(pg_get_expr(p.polqual, p.polrelid), pg_get_expr(p.polwithcheck, p.polrelid))
          ~ '''(resources|student-photos|institute-assets|logos)'''
  LOOP
    EXECUTE format('DROP POLICY %I ON storage.objects', r.polname);
  END LOOP;
END $$;
-- An admin opens a study file of their own institute ("resources" only shows them their own)
CREATE POLICY bansal_admin_opens_resource ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'resources' AND (SELECT public.admin_can())
         AND EXISTS (SELECT 1 FROM public.resources r WHERE r.file_path = storage.objects.name));
-- A student uploads or replaces their own photo: <their id>.<png, jpg, …>
CREATE POLICY bansal_student_own_photo ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'student-photos' AND split_part(name, '.', 1) = (SELECT public.current_student_id())::text)
  WITH CHECK (bucket_id = 'student-photos' AND split_part(name, '.', 1) = (SELECT public.current_student_id())::text);
COMMIT;

-- Check. "rules" should be 43 and "file_rules" 2. "triggers" lists database triggers that might need a
-- closer look; please send it back if it is not empty.
SELECT
  (SELECT count(*) FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = 'public'::regnamespace AND p.polpermissive) AS rules,
  (SELECT count(*) FROM pg_policy p WHERE p.polrelid = 'storage.objects'::regclass
     AND concat(pg_get_expr(p.polqual, p.polrelid), pg_get_expr(p.polwithcheck, p.polrelid)) ~ '''(resources|student-photos|institute-assets|logos)''') AS file_rules,
  (SELECT string_agg(format('%s: %s', t.tgrelid::regclass, f.proname), ', ') FROM pg_trigger t JOIN pg_proc f ON f.oid = t.tgfoid
    WHERE NOT t.tgisinternal AND NOT f.prosecdef AND f.pronamespace = 'public'::regnamespace
      AND t.tgrelid::regclass::text IN ('students', 'batches', 'grievances', 'enquiries', 'exams', 'fee_templates', 'fee_template_installments')
      AND f.prosrc ~* '(insert\s+into|update\s+\S+\s+set|delete\s+from|select\s)') AS triggers;
