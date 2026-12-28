// POST /api/auth/student-login
// Public unauthenticated route — MUST use service client, not cookie-based client.
// Accepts  { studentCode }
// Returns  { loginEmail }  so the browser can call supabase.auth.signInWithPassword
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getPublicTenantId } from '@/lib/tenantConfig'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const studentCode = String(body?.studentCode ?? '').trim()

    if (!studentCode) {
      return NextResponse.json({ error: 'Student ID is required.' }, { status: 400 })
    }

    // Use service client — this route is called before any session exists
    const supabase = createServiceClient()

    // Student IDs repeat across institutes, so look only in the one being visited
    const tenantId = await getPublicTenantId()
    const { data: row, error } = tenantId
      ? await supabase.from('students').select('login_email, is_login_enabled, account_status')
          .eq('tenant_id', tenantId).eq('student_code', studentCode).maybeSingle()
      : { data: null, error: null }

    if (error) {
      console.error('[student-login] lookup error:', error.message)
      return NextResponse.json({ error: 'Server error. Please try again.' }, { status: 500 })
    }

    if (!row || !row.login_email) {
      return NextResponse.json({ error: 'Invalid Student ID or password.' }, { status: 401 })
    }

    if (!row.is_login_enabled) {
      return NextResponse.json(
        { error: 'Your login access is disabled. Contact your institute.' },
        { status: 403 }
      )
    }

    if (row.account_status === 'SUSPENDED') {
      return NextResponse.json(
        { error: 'Your account has been suspended. Contact your institute.' },
        { status: 403 }
      )
    }

    return NextResponse.json({ loginEmail: row.login_email })
  } catch (err) {
    console.error('[student-login] unexpected error:', err)
    return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 })
  }
}
