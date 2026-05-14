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
  | 'admin_created'
  | 'admin_role_changed'
  | 'admin_suspended'
  | 'admin_reactivated'
  | 'admin_password_reset'
  | 'student_password_reset'
  | 'student_created'
  | 'student_suspended'
  | 'cms_publish'
  | 'cms_rollback'
  | 'cms_page_published'    // legacy alias
  | 'cms_page_rolled_back'  // legacy alias
  | 'banner_published'
  | 'banner_removed'
  | 'permissions_changed'
  | 'role_changed'

export type AuditActorType = 'admin' | 'superadmin' | 'system'

export interface AppendAuditLogInput {
  tenant_id:      string | null    // FIX: added so activity feed can filter by tenant
  actor_admin_id: string | null    // null for system-initiated actions
  actor_type?:    AuditActorType
  action_type:    AuditActionType
  target_type?:   string
  target_id?:     string
  target_label?:  string
  metadata?:      Record<string, unknown>
  ip_address?:    string
  user_agent?:    string
}

/**
 * Append a record to audit_logs using the service role.
 * Fire-and-forget — awaitable but non-blocking on failure.
 */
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
