// lib/studentLogin.ts
// Server-side: creates the auth account for a student and links it to their record.
import type { SupabaseClient } from '@supabase/supabase-js'

export async function createStudentLogin(service: SupabaseClient, input: {
  studentId: string
  tenantId: string
  email: string
  password: string
  mustChangePassword?: boolean
  loginEnabled?: boolean
}): Promise<{ authUserId: string; error: null } | { authUserId: null; error: string }> {
  const { data, error } = await service.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
  })
  if (error || !data.user) return { authUserId: null, error: error?.message ?? 'Failed to create auth user' }

  const { error: linkError } = await service
    .from('students')
    .update({
      auth_user_id: data.user.id,
      login_email: input.email,
      must_change_password: input.mustChangePassword ?? true,
      is_login_enabled: input.loginEnabled ?? true,
    })
    .eq('id', input.studentId)
    .eq('tenant_id', input.tenantId)

  if (linkError) {
    await service.auth.admin.deleteUser(data.user.id)
    return { authUserId: null, error: linkError.message }
  }
  return { authUserId: data.user.id, error: null }
}
