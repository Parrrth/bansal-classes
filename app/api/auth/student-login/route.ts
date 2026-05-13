// POST /api/auth/student-login
// Public unauthenticated route — MUST use service client, not cookie-based client.
// Accepts  { studentCode }
// Returns  { loginEmail }  so the browser can call supabase.auth.signInWithPassword
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const studentCode = String(body?.studentCode ?? '').trim()

    if (!studentCode) {
      return NextResponse.json({ error: 'Student ID is required.' }, { status: 400 })
    }

    // Use service client — this route is called before any session exists
    const supabase = createServiceClient()

    const { data, error } = await supabase
      .rpc('get_student_login_email', { p_student_code: studentCode })

    if (error) {
      console.error('[student-login] rpc error:', error.message)
      return NextResponse.json({ error: 'Server error. Please try again.' }, { status: 500 })
    }

    const row = Array.isArray(data) ? data[0] : data

    if (!row || !row.student_login_email) {
      return NextResponse.json({ error: 'Invalid Student ID or password.' }, { status: 401 })
    }

    if (!row.s_is_login_enabled) {
      return NextResponse.json(
        { error: 'Your login access is disabled. Contact your institute.' },
        { status: 403 }
      )
    }

    if (row.s_account_status === 'SUSPENDED') {
      return NextResponse.json(
        { error: 'Your account has been suspended. Contact your institute.' },
        { status: 403 }
      )
    }

    return NextResponse.json({ loginEmail: row.student_login_email })
  } catch (err) {
    console.error('[student-login] unexpected error:', err)
    return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 })
  }
}
