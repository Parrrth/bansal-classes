// lib/auditLog.ts
// Server-side helper to write append-only audit_logs entries.
// Uses the SERVICE ROLE key — never expose this to the browser.
// Import only in API routes (route.ts) or server actions.

import { createClient } from '@supabase/supabase-js'

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

export type AuditActionType =
  // ── Admin lifecycle ──────────────────────────────────────
  | 'admin_created'
  | 'admin_role_changed'
  | 'admin_suspended'
  | 'admin_reactivated'
  | 'admin_deleted'
  | 'admin_password_reset'
  // ── Student management ───────────────────────────────────
  | 'student_created'
  | 'student_updated'
  | 'student_deleted'
  | 'student_suspended'
  | 'student_password_reset'
  | 'student_login_toggled'
  | 'student_batch_changed'
  | 'student_csv_imported'
  // ── Fee management ───────────────────────────────────────
  | 'fee_installment_added'
  | 'fee_installment_edited'
  | 'fee_installment_deleted'
  | 'fee_bulk_updated'
  | 'fee_template_applied'
  | 'fee_batch_generated'
  | 'fee_payment_request_actioned'
  // ── Attendance ───────────────────────────────────────────
  | 'attendance_marked'
  | 'attendance_bulk_marked'
  // ── Batch / Class management ─────────────────────────────
  | 'batch_created'
  | 'batch_updated'
  | 'batch_deleted'
  // ── Exam / Result management ─────────────────────────────
  | 'exam_created'
  | 'exam_updated'
  | 'exam_deleted'
  | 'result_uploaded'
  | 'result_deleted'
  // ── Timetable ────────────────────────────────────────────
  | 'timetable_updated'
  // ── Notifications ────────────────────────────────────────
  | 'notification_sent'
  // ── Announcements ────────────────────────────────────────
  | 'announcement_created'
  | 'announcement_deleted'
  // ── CMS ──────────────────────────────────────────────────
  | 'cms_publish'
  | 'cms_rollback'
  | 'cms_page_deleted'
  | 'cms_page_published'      // legacy alias kept for DB compatibility
  | 'cms_page_rolled_back'    // legacy alias kept for DB compatibility
  // ── Banners ──────────────────────────────────────────────
  | 'banner_published'
  | 'banner_removed'
  // ── RBAC / Permissions ───────────────────────────────────
  | 'permissions_changed'
  | 'role_changed'
  // ── Settings ─────────────────────────────────────────────
  | 'branding_updated'
  | 'institute_setup'
  | 'institute_deactivated'
  | 'institute_reactivated'
  | 'institute_deleted'

export type AuditActorType = 'admin' | 'superadmin' | 'system'

export interface AppendAuditLogInput {
  tenant_id:      string | null
  actor_admin_id: string | null
  actor_type?:    AuditActorType
  action_type:    AuditActionType
  target_type?:   string
  // null is valid for bulk/non-entity actions (e.g. CSV import, batch ops)
  target_id?:     string | null
  target_label?:  string
  metadata?:      Record<string, unknown>
  ip_address?:    string
  user_agent?:    string
}

export async function appendAuditLog(input: AppendAuditLogInput): Promise<void> {
  try {
    const { error } = await serviceSupabase
      .from('audit_logs')
      .insert({
        tenant_id:      input.tenant_id,
        actor_admin_id: input.actor_admin_id,
        actor_type:     input.actor_type ?? 'admin',
        action_type:    input.action_type,
        target_type:    input.target_type ?? null,
        target_id:      input.target_id ?? null,
        target_label:   input.target_label ?? null,
        metadata:       input.metadata ?? {},
        ip_address:     input.ip_address ?? null,
        user_agent:     input.user_agent ?? null,
      })

    if (error) {
      console.error('[auditLog] Failed to write audit entry:', error.message)
    }
  } catch (err) {
    console.error('[auditLog] Unexpected error:', err)
  }
}
