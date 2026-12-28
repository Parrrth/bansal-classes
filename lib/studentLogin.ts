// lib/studentLogin.ts
// Server-side: student login accounts. Admins never see or choose a password. The student gets a
// temporary one by email and must replace it at first sign-in. Pass a service-role client.
import { randomInt } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { sendMail } from '@/lib/mailer'
import { instituteUrl } from '@/lib/tenantConfig'

export const MIN_PASSWORD = 8

/** Columns of a student who still has to replace a temporary password. */
export const TEMP_PASSWORD_FLAGS = { must_change_password: true, is_temp_password: true }

/** 12 random characters with every kind a password rule may ask for, and none that look alike (0/O, 1/l/I). */
export function temporaryPassword(): string {
  const sets = ['ABCDEFGHJKMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789', '@#%+']
  const all = sets.slice(0, 3).join('')
  const pick = (from: string) => from[randomInt(from.length)]
  const chars = [...sets.map(pick), ...Array.from({ length: 8 }, () => pick(all))]
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

/** Supabase's message, or a clearer one when the email is taken. */
export function loginErrorMessage(error: { code?: string; message?: string } | null): string {
  if (error?.code === 'email_exists' || /already (been )?registered/i.test(error?.message ?? '')) {
    return 'This email address already has a login. Every student needs their own email address.'
  }
  return error?.message ?? 'The login could not be created.'
}

/** Creates the auth account. Link its id to the student, or delete it if that fails. */
export async function createAuthUser(service: SupabaseClient, email: string, password: string):
  Promise<{ id: string; error: null } | { id: null; error: string }> {
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true })
  return error || !data.user ? { id: null, error: loginErrorMessage(error) } : { id: data.user.id, error: null }
}

/** Emails the temporary password. False when it could not be sent. */
export async function emailLoginDetails(service: SupabaseClient, input: {
  tenantId: string; name: string | null; email: string; password: string
}): Promise<boolean> {
  const { data: tenant } = await service.from('tenant_settings').select('name, slug').eq('id', input.tenantId).maybeSingle()
  const institute = tenant?.name || 'Your institute'
  return sendMail({
    to: input.email,
    institute,
    subject: `Your ${institute} student login`,
    lines: [`Hello ${input.name || 'student'},`, `Your student account at ${institute} is ready. Sign in with these details:`],
    details: [{ label: 'Email', value: input.email }, { label: 'Temporary password', value: input.password }],
    button: { label: 'Sign in', url: `${instituteUrl(tenant?.slug)}/portal?tab=student` },
    footer: 'You will be asked to choose your own password the first time you sign in. Do not share this email with anyone.',
  })
}

/** Records that the student now has a password only they know. */
export async function markPasswordChosen(service: SupabaseClient, authUserId: string): Promise<string | null> {
  const { error } = await service
    .from('students')
    .update({
      must_change_password: false, is_temp_password: false, force_password_reset: false,
      password_reset_at: new Date().toISOString(),
    })
    .eq('auth_user_id', authUserId)
  return error?.message ?? null
}
