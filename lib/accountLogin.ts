// lib/accountLogin.ts
// Server-side: login accounts of students and admins. Nobody sees or chooses another person's
// password. People get a temporary one by email and must replace it at first sign-in.
// Pass a service-role client.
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
    return 'This email address already has a login. Everyone needs their own email address.'
  }
  return error?.message ?? 'The login could not be created.'
}

/** Creates the auth account. Link its id to the student or admin, or delete it if that fails. */
export async function createAuthUser(service: SupabaseClient, email: string, password: string):
  Promise<{ id: string; error: null } | { id: null; error: string }> {
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true })
  return error || !data.user ? { id: null, error: loginErrorMessage(error) } : { id: data.user.id, error: null }
}

/** Emails the temporary password. False when it could not be sent. */
export async function emailLoginDetails(service: SupabaseClient, input: {
  tenantId: string; name: string | null; email: string; password: string; as?: 'student' | 'admin'
}): Promise<boolean> {
  const { data: tenant } = await service.from('tenant_settings').select('name, slug').eq('id', input.tenantId).maybeSingle()
  const institute = tenant?.name || 'Your institute'
  const as = input.as ?? 'student'
  return sendMail({
    to: input.email,
    institute,
    subject: `Your ${institute} ${as} login`,
    lines: [`Hello ${input.name || as},`, `Your ${as} account at ${institute} is ready. Sign in with these details:`],
    details: [{ label: 'Email', value: input.email }, { label: 'Temporary password', value: input.password }],
    button: { label: 'Sign in', url: `${instituteUrl(tenant?.slug)}/portal?tab=${as}` },
    footer: 'You will be asked to choose your own password the first time you sign in. Do not share this email with anyone.',
  })
}

/** Emails a one-time link to choose a new password. `site` is where the link opens. */
export async function emailResetLink(service: SupabaseClient, input: {
  tenantId: string; name: string | null; email: string; site: string
}): Promise<boolean> {
  const { data: link, error } = await service.auth.admin.generateLink({ type: 'recovery', email: input.email })
  if (error) throw new Error(error.message)
  const { data: tenant } = await service.from('tenant_settings').select('name').eq('id', input.tenantId).maybeSingle()
  const institute = tenant?.name || 'Your institute'
  return sendMail({
    to: input.email,
    institute,
    subject: `Reset your ${institute} password`,
    lines: [`Hello${input.name ? ` ${input.name}` : ''},`, 'We received a request to reset your password. Use the button below to choose a new one.'],
    button: { label: 'Choose a new password', url: `${input.site}/reset-password?token=${encodeURIComponent(link.properties.hashed_token)}` },
    footer: 'The link works once and expires soon. If you did not ask for this, ignore this email and your password stays the same.',
  })
}

/** Records that the account's owner now has a password only they know. */
export async function markPasswordChosen(service: SupabaseClient, authUserId: string): Promise<string | null> {
  const [student, admin] = await Promise.all([
    service.from('students').update({
      must_change_password: false, is_temp_password: false, force_password_reset: false,
      password_reset_at: new Date().toISOString(),
    }).eq('auth_user_id', authUserId),
    service.from('admins').update({ must_change_password: false }).eq('auth_user_id', authUserId),
  ])
  return student.error?.message ?? admin.error?.message ?? null
}
