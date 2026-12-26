-- Migration: 20261226_concessions_receipts_permissions.sql
-- Safe to run more than once. Deletes no data.

-- 1. The concession each installment was paid with: { "<concession id>": amount }.
--    Stored at payment time so later concession edits never change old receipts.
ALTER TABLE public.fee_installments
  ADD COLUMN IF NOT EXISTS concession_breakdown jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 2. Per-institute receipt wording and layout (Settings > Fee Receipt).
ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS receipt_settings jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 3. admins.permissions used to hold only the exceptions to a role, so most rows were {}.
--    Store the full list, keeping any exception already set. What admins can do is unchanged.
UPDATE public.admins a
SET permissions = (
  SELECT jsonb_object_agg(k.key, a.role = 'superadmin' OR k.roles ? a.role)
  FROM (VALUES
    ('can_edit_cms',                '["owner_admin","content_admin"]'::jsonb),
    ('can_publish_cms',             '["owner_admin","content_admin"]'),
    ('can_edit_branding',           '["owner_admin"]'),
    ('can_manage_students',         '["owner_admin","ops_admin"]'),
    ('can_manage_fees',             '["owner_admin","ops_admin"]'),
    ('can_manage_exams',            '["owner_admin","ops_admin"]'),
    ('can_manage_attendance',       '["owner_admin","ops_admin"]'),
    ('can_manage_timetable',        '["owner_admin","ops_admin"]'),
    ('can_manage_resources',        '["owner_admin","ops_admin"]'),
    ('can_manage_announcements',    '["owner_admin","content_admin","ops_admin"]'),
    ('can_manage_admins',           '["owner_admin"]'),
    ('can_view_audit_logs',         '["owner_admin"]'),
    ('can_reset_admin_passwords',   '[]'),
    ('can_reset_student_passwords', '["owner_admin","ops_admin"]')
  ) AS k(key, roles)
) || COALESCE(a.permissions, '{}'::jsonb);

-- 4. The audit log rejected some actions the app records, so those entries were lost.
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
  'cms_page_deleted'
));

-- 5. This policy let a signed-in student change any column of their own unpaid
--    installment, including the amount. Payment requests go through the server
--    (/api/student/request-payment), which does not need it.
DROP POLICY IF EXISTS "fee_installments_student_update_request" ON public.fee_installments;

NOTIFY pgrst, 'reload schema';
