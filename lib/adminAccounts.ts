// lib/adminAccounts.ts
// Server-side: creating admins and deciding who may manage whom. Pass a service-role client.
import type { SupabaseClient } from '@supabase/supabase-js'
import { requirePermission, type AdminRecord } from '@/lib/requireAdmin'
import { createServiceClient } from '@/lib/supabase/server'
import { canAssignRole, type AdminRole, type PermissionKey } from '@/lib/rbac'
import { createAuthUser, emailLoginDetails, loginErrorMessage, temporaryPassword } from '@/lib/accountLogin'

const UNIQUE_VIOLATION = '23505'
export const MAIL_NOT_READY = 'Email sending is not set up yet, so login details cannot be sent. Nothing was changed.'

type Failure = { ok: false; status: number; error: string }
const failure = (status: number, error: string): Failure => ({ ok: false, status, error })

export type ManagedAdmin = {
  id: string; name: string | null; email: string | null; role: AdminRole; tenant_id: string
  auth_user_id: string | null; is_active: boolean; must_change_password: boolean; permissions: Record<string, boolean> | null
}
const COLUMNS = 'id, name, email, role, tenant_id, auth_user_id, is_active, must_change_password, permissions'

/** The signed-in admin and the one they want to change: same institute, lower role, never themselves. */
export async function manageAdmin(adminId: string):
  Promise<{ ok: true; actor: AdminRecord; target: ManagedAdmin; service: SupabaseClient } | Failure> {
  const { admin: actor, error, status } = await requirePermission('can_manage_admins')
  if (!actor) return failure(status, error)
  if (adminId === actor.id) return failure(400, 'You cannot change your own account here.')

  const service = createServiceClient()
  const { data: target } = await service
    .from('admins').select(COLUMNS).eq('id', adminId).eq('tenant_id', actor.tenant_id).maybeSingle<ManagedAdmin>()
  if (!target) return failure(404, 'Admin not found.')
  if (!canAssignRole(actor.role, target.role)) return failure(403, 'You can only manage admins with a role below yours.')
  return { ok: true, actor, target, service }
}

/** The institute's superadmin. The database allows only one. */
export async function findSuperadmin(service: SupabaseClient, tenantId: string): Promise<ManagedAdmin | null> {
  const { data, error } = await service
    .from('admins').select(COLUMNS).eq('tenant_id', tenantId).eq('role', 'superadmin').limit(1).maybeSingle<ManagedAdmin>()
  if (error) throw new Error(error.message)
  return data
}

function saveError(error: { code?: string; message: string }): Failure {
  if (error.code !== UNIQUE_VIOLATION) return failure(500, error.message)
  return /superadmin/.test(error.message)
    ? failure(409, 'This institute already has a superadmin.')
    : failure(409, 'This email address already belongs to an admin. Everyone needs their own email address.')
}

/** Creates an admin with a temporary password and emails it. Leaves nothing behind when it fails. */
export async function createAdmin(service: SupabaseClient, input: {
  tenantId: string; name: string; email: string; role: AdminRole; permissions: Record<PermissionKey, boolean>
}): Promise<{ ok: true; id: string; emailSent: boolean } | Failure> {
  const { tenantId, name, email, role, permissions } = input
  const password = temporaryPassword()
  const login = await createAuthUser(service, email, password)
  if (login.error !== null) return failure(400, login.error)

  const { data: admin, error } = await service
    .from('admins')
    .insert({ auth_user_id: login.id, tenant_id: tenantId, name, email, role, permissions, is_active: true, must_change_password: true })
    .select('id').single()
  if (error) {
    await service.auth.admin.deleteUser(login.id)
    return saveError(error)
  }
  return { ok: true, id: admin.id, emailSent: await emailLoginDetails(service, { tenantId, name, email, password, as: 'admin' }) }
}

/** Replaces the password with a new temporary one, at a corrected address if given, and emails it. */
export async function resendAdminLogin(service: SupabaseClient, target: ManagedAdmin, email: string):
  Promise<{ ok: true; emailSent: boolean } | Failure> {
  const password = temporaryPassword()
  let authUserId = target.auth_user_id
  if (!authUserId) {
    const login = await createAuthUser(service, email, password)
    if (login.error !== null) return failure(400, login.error)
    authUserId = login.id
  }

  // The row first: if the address is taken, the working login stays as it is
  const { error } = await service
    .from('admins').update({ auth_user_id: authUserId, email, must_change_password: true }).eq('id', target.id)
  if (error) {
    if (!target.auth_user_id) await service.auth.admin.deleteUser(authUserId)
    return saveError(error)
  }
  if (target.auth_user_id) {
    const { error: authError } = await service.auth.admin.updateUserById(authUserId, { email, password, email_confirm: true })
    if (authError) {
      await service.from('admins').update({ email: target.email, must_change_password: target.must_change_password }).eq('id', target.id)
      return failure(400, loginErrorMessage(authError))
    }
  }
  return { ok: true, emailSent: await emailLoginDetails(service, { tenantId: target.tenant_id, name: target.name, email, password, as: 'admin' }) }
}
