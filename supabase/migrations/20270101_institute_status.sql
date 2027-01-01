-- Lets the platform team make an institute inactive, and keeps the browser away from institute settings.
-- Run once in Supabase → SQL Editor, before or after deploying. Safe to run again. It deletes nothing
-- and every institute stays active.

BEGIN;

-- 1. Empty means active. Otherwise the moment the institute was made inactive.
ALTER TABLE public.tenant_settings ADD COLUMN IF NOT EXISTS deactivated_at timestamptz;

-- 2. People of an inactive institute belong to no institute, so open browser tabs stop working at once
CREATE OR REPLACE FUNCTION public.current_tenant_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT t.id FROM public.tenant_settings t
  WHERE t.deactivated_at IS NULL AND t.id = COALESCE(
    (SELECT a.tenant_id FROM public.admins   a WHERE a.auth_user_id = auth.uid() AND a.is_active LIMIT 1),
    (SELECT s.tenant_id FROM public.students s WHERE s.auth_user_id = auth.uid() LIMIT 1)
  )
$$;

-- 3. Institutes are created, changed and deleted only by the app's server, which checks who may do it.
--    Deleting one takes everything with it, so no signed-in browser may ever do that directly.
--    Signed-in people can only read their own institute's row (used to refresh open pages after a change).
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.tenant_settings FROM anon, authenticated;
ALTER TABLE public.tenant_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_settings_read_own ON public.tenant_settings;
CREATE POLICY tenant_settings_read_own ON public.tenant_settings FOR SELECT TO authenticated
  USING (id = (SELECT public.current_tenant_id()));

--    The old "timetable" table is not used any more ("timetables" is). Close it to browsers too.
DO $$
BEGIN
  IF to_regclass('public.timetable') IS NOT NULL THEN
    ALTER TABLE public.timetable ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.timetable FROM anon, authenticated;
  END IF;
END $$;

-- 4. Let the activity log record it
ALTER TABLE public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_action_type_check;
ALTER TABLE public.audit_logs ADD CONSTRAINT audit_logs_action_type_check CHECK (action_type IN (
  'admin_created', 'admin_role_changed', 'admin_suspended', 'admin_reactivated',
  'admin_password_reset', 'student_created', 'student_updated', 'student_deleted',
  'student_suspended', 'student_password_reset', 'student_login_toggled', 'student_batch_changed',
  'student_csv_imported', 'fee_installment_added', 'fee_installment_edited', 'fee_installment_deleted',
  'fee_bulk_updated', 'fee_template_applied', 'fee_batch_generated', 'fee_payment_request_actioned',
  'attendance_marked', 'attendance_bulk_marked', 'batch_created', 'batch_updated',
  'batch_deleted', 'exam_created', 'exam_updated', 'exam_deleted',
  'result_uploaded', 'result_deleted', 'timetable_updated', 'notification_sent',
  'announcement_created', 'announcement_deleted', 'cms_publish', 'cms_rollback',
  'cms_page_published', 'cms_page_rolled_back', 'banner_published', 'banner_removed',
  'permissions_changed', 'role_changed', 'branding_updated', 'institute_setup',
  'cms_page_deleted', 'admin_deleted', 'institute_deactivated', 'institute_reactivated', 'institute_deleted'
));

NOTIFY pgrst, 'reload schema';
COMMIT;

-- Check: every institute, oldest (main) first. "active" should say true for all of them.
SELECT name, slug, deactivated_at IS NULL AS active FROM public.tenant_settings ORDER BY created_at;
