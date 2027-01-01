// POST /api/auth/forgot-password — public. { email }
// Emails a student or admin a link to choose a new password. The answer is the same whether or not the
// email has an account, so nobody can use this to find out who has an account.
import type { SupabaseClient } from '@supabase/supabase-js'
import { after, NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { loginEmail } from '@/lib/validation'
import { mailConfigured } from '@/lib/mailer'
import { emailResetLink } from '@/lib/accountLogin'
import { getPublicTenantId, siteUrl } from '@/lib/tenantConfig'
import { slugFromHost } from '@/lib/publicTenant'
import { instituteInactive } from '@/lib/tenantAccess'

const WAIT_SECONDS = 60

type Person = { name: string | null; auth_user_id: string; tenant_id: string }

/** The student or admin allowed to reset by email. Superadmins are not: they ask the platform team. */
async function findPerson(service: SupabaseClient, email: string, tenantId: string | null): Promise<Person | null> {
  let admins = service.from('admins').select('name, auth_user_id, tenant_id')
    .eq('email', email).eq('is_active', true).neq('role', 'superadmin').not('auth_user_id', 'is', null)
  let students = service.from('students').select('name, auth_user_id, tenant_id')
    .eq('login_email', email).eq('account_status', 'ACTIVE').eq('is_login_enabled', true).not('auth_user_id', 'is', null)
  if (tenantId) {
    admins = admins.eq('tenant_id', tenantId)
    students = students.eq('tenant_id', tenantId)
  }
  const [admin, student] = await Promise.all([admins.limit(1), students.limit(1)])
  if (admin.error || student.error) throw new Error((admin.error ?? student.error)!.message)
  if (admin.data[0]) return admin.data[0]
  if (!student.data[0]) return null

  // A student record linked to an admin's login by mistake must not open that admin's account
  const { data: linked } = await service.from('admins').select('id').eq('auth_user_id', student.data[0].auth_user_id).maybeSingle()
  return linked ? null : student.data[0]
}

/** Runs after the answer is sent, so its timing gives nothing away either. */
async function sendResetLink(email: string, site: string, tenantId: string | null) {
  const service = createServiceClient()
  const person = await findPerson(service, email, tenantId)
  if (!person || await instituteInactive(service, person.tenant_id)) return

  // The saved email can differ from the login's own; only that one can receive a working link
  const { data: account } = await service.auth.admin.getUserById(person.auth_user_id)
  if (account.user?.email?.toLowerCase() !== email) return
  const last = account.user.recovery_sent_at
  if (last && Date.now() - new Date(last).getTime() < WAIT_SECONDS * 1000) return

  await emailResetLink(service, { tenantId: person.tenant_id, name: person.name, email, site })
}

export async function POST(req: NextRequest) {
  try {
    const parsed = loginEmail('Please enter a valid email address.').safeParse((await req.json().catch(() => null))?.email)
    if (!parsed.success) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    if (!mailConfigured()) {
      return NextResponse.json({ error: 'Password reset emails are not available right now. Please contact your institute.' }, { status: 503 })
    }

    // On an institute's own address, only its people
    const onInstituteAddress = !!slugFromHost(req.headers.get('host'))
    const tenantId = onInstituteAddress ? await getPublicTenantId() : null
    if (onInstituteAddress && !tenantId) {
      return NextResponse.json({ error: 'No institute was found at this address.' }, { status: 404 })
    }
    const site = await siteUrl()
    after(() => sendResetLink(parsed.data, site, tenantId).catch(err => console.error('[forgot-password]', err)))
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[forgot-password]', err)
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
