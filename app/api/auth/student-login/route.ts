// POST /api/auth/student-login
// Accepts { studentCode, password }
// Resolves student_code -> login_email via DB function (anon-safe)
// Returns { loginEmail } so client can call signInWithPassword
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const studentCode = String(body?.studentCode ?? '').trim()
    if (!studentCode) {
      return NextResponse.json({ error: 'Student ID is required.' }, { status: 400 })
    }

    const supabase = await createClient()

    // Call the security-definer function we created in DB
    // It returns login_email, account_status, is_login_enabled
    const { data, error } = await supabase
      .rpc('get_student_login_email', { p_student_code: studentCode })

    if (error) {
      console.error('[student-login] rpc error:', error)
      return NextResponse.json({ error: 'Server error. Please try again.' }, { status: 500 })
    }

    const row = Array.isArray(data) ? data[0] : data

    if (!row || !row.student_login_email) {
      // Intentionally vague — don't reveal whether ID exists
      return NextResponse.json({ error: 'Invalid Student ID or password.' }, { status: 401 })
    }

    if (!row.s_is_login_enabled) {
      return NextResponse.json({ error: 'Your login access is disabled. Contact your institute.' }, { status: 403 })
    }

    if (row.s_account_status === 'SUSPENDED') {
      return NextResponse.json({ error: 'Your account has been suspended. Contact your institute.' }, { status: 403 })
    }

    // Return the synthetic login_email so the client can sign in
    return NextResponse.json({ loginEmail: row.student_login_email })
  } catch (err) {
    console.error('[student-login]', err)
    return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 })
  }
}
