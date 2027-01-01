// POST /api/auth/verify-role
// Called client-side AFTER supabase.auth.signInWithPassword succeeds.
// The request carries the user's session cookie — createClient() reads it
// and queries under the user's identity (not anon), which satisfies RLS.
// Falls back to service client if cookie-based lookup returns nothing.
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { INSTITUTE_INACTIVE, instituteInactive, studentBlocked } from '@/lib/tenantAccess'
import { getPublicTenantId } from '@/lib/tenantConfig'
import { slugFromHost } from '@/lib/publicTenant'

/** On an institute's own address only its accounts may sign in. The main address accepts everyone. */
async function wrongInstitute(req: NextRequest, tenantId: string | null) {
  if (!tenantId || !slugFromHost(req.headers.get('host'))) return null
  if (await getPublicTenantId() === tenantId) return null
  return NextResponse.json({
    error: 'wrong_institute',
    message: "This account belongs to a different institute. Please sign in at your own institute's web address.",
  }, { status: 403 })
}

export async function POST(req: NextRequest) {
  try {
    const { tab } = await req.json()

    // Use service client — most reliable, bypasses any RLS issues entirely
    // This is safe because this route is server-side only and never exposes
    // the service key to the browser.
    const supabase = createServiceClient()

    // Get the user from the Authorization header sent by the client
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.replace('Bearer ', '')

    // Verify the token and get user
    const { data: { user }, error: userError } = await supabase.auth.getUser(token)

    if (userError || !user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 })
    }

    if (tab === 'admin') {
      const { data: admin, error } = await supabase
        .from('admins')
        .select('id, role, is_active, tenant_id, must_change_password')
        .eq('auth_user_id', user.id)
        .maybeSingle()

      if (error) {
        console.error('[verify-role] admin lookup error:', error.message)
        return NextResponse.json({ error: 'Server error' }, { status: 500 })
      }

      if (!admin) {
        return NextResponse.json({ error: 'no_admin_account' }, { status: 404 })
      }

      if (!admin.is_active) {
        return NextResponse.json({ error: 'account_suspended' }, { status: 403 })
      }

      const wrong = await wrongInstitute(req, admin.tenant_id)
      if (wrong) return wrong
      if (await instituteInactive(supabase, admin.tenant_id)) {
        return NextResponse.json({ error: 'institute_inactive', message: INSTITUTE_INACTIVE }, { status: 403 })
      }

      const redirectTo = admin.must_change_password ? '/account/password' : '/dashboard/admin'
      return NextResponse.json({ redirectTo, role: admin.role })

    } else {
      const { data: student, error } = await supabase
        .from('students')
        .select('id, tenant_id, account_status, is_login_enabled, must_change_password')
        .eq('auth_user_id', user.id)
        .maybeSingle()

      if (error) {
        console.error('[verify-role] student lookup error:', error.message)
        return NextResponse.json({ error: 'Server error' }, { status: 500 })
      }

      if (!student) {
        return NextResponse.json({ error: 'no_student_account' }, { status: 404 })
      }

      if (student.account_status !== 'ACTIVE' || !student.is_login_enabled) {
        return NextResponse.json({ error: 'account_inactive' }, { status: 403 })
      }

      const wrong = await wrongInstitute(req, student.tenant_id)
      if (wrong) return wrong

      const closed = await studentBlocked(supabase, student.tenant_id)
      if (closed) return NextResponse.json({ error: 'institute_closed', message: closed.error }, { status: closed.status })

      const redirectTo = student.must_change_password
        ? '/dashboard/student/change-password'
        : '/dashboard/student'

      return NextResponse.json({ redirectTo })
    }

  } catch (err) {
    console.error('[verify-role] unexpected error:', err)
    return NextResponse.json({ error: 'Unexpected error' }, { status: 500 })
  }
}