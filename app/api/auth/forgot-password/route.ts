// POST /api/auth/forgot-password — public. { email }
// Emails a student a link to choose a new password. The answer is the same whether or not the
// email has an account, so nobody can use this to find out who studies here.
import { after, NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { loginEmail } from '@/lib/validation'
import { mailConfigured, sendMail } from '@/lib/mailer'
import { getPublicTenantId, siteUrl } from '@/lib/tenantConfig'
import { slugFromHost } from '@/lib/publicTenant'

const WAIT_SECONDS = 60

/** Runs after the answer is sent, so its timing gives nothing away either. */
async function sendResetLink(email: string, site: string, tenantId: string | null) {
  const service = createServiceClient()
  let query = service
    .from('students')
    .select('name, auth_user_id, tenant_id')
    .eq('login_email', email).eq('account_status', 'ACTIVE').eq('is_login_enabled', true)
    .not('auth_user_id', 'is', null)
  if (tenantId) query = query.eq('tenant_id', tenantId)
  const { data: students, error } = await query.limit(1)
  if (error) throw new Error(error.message)
  const student = students[0]
  if (!student) return

  // The saved email can differ from the login's own; only that one can receive a working link
  const { data: account } = await service.auth.admin.getUserById(student.auth_user_id)
  if (account.user?.email?.toLowerCase() !== email) return
  const last = account.user.recovery_sent_at
  if (last && Date.now() - new Date(last).getTime() < WAIT_SECONDS * 1000) return

  const { data: adminAccount } = await service.from('admins').select('id').eq('auth_user_id', student.auth_user_id).maybeSingle()
  if (adminAccount) return

  const { data: link, error: linkError } = await service.auth.admin.generateLink({ type: 'recovery', email })
  if (linkError) throw new Error(linkError.message)

  const { data: tenant } = await service.from('tenant_settings').select('name').eq('id', student.tenant_id).maybeSingle()
  const institute = tenant?.name || 'Your institute'
  await sendMail({
    to: email,
    institute,
    subject: `Reset your ${institute} password`,
    lines: [`Hello ${student.name || 'student'},`, 'We received a request to reset your password. Use the button below to choose a new one.'],
    button: { label: 'Choose a new password', url: `${site}/reset-password?token=${encodeURIComponent(link.properties.hashed_token)}` },
    footer: 'The link works once and expires soon. If you did not ask for this, ignore this email and your password stays the same.',
  })
}

export async function POST(req: NextRequest) {
  try {
    const parsed = loginEmail('Please enter a valid email address.').safeParse((await req.json().catch(() => null))?.email)
    if (!parsed.success) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    if (!mailConfigured()) {
      return NextResponse.json({ error: 'Password reset emails are not available right now. Please contact your institute.' }, { status: 503 })
    }

    // On an institute's own address, only its students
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
