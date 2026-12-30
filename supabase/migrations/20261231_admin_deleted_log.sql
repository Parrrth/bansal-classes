-- Lets the activity log record that an admin was deleted. Run once in Supabase → SQL Editor.
-- Safe to run again, before or after deploying. It changes no data.

BEGIN;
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
  'cms_page_deleted', 'admin_deleted'
));
COMMIT;

-- Check: should say true
SELECT pg_get_constraintdef(oid) LIKE '%admin_deleted%' AS ready
FROM pg_constraint WHERE conname = 'audit_logs_action_type_check';
