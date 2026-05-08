// app/api/auth/student-login/route.ts
// Single endpoint: looks up student by student_code, then signs in via Supabase Auth.

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  // ── Init server client inside handler (async, cookie-aware) ──
  const supabase = await createClient()

  const body = await req.json()
  const studentCode = String(body.student_code || '').trim().toUpperCase()
  const password = String(body.password || '')

  if (!studentCode || !password) {
    return NextResponse.json(
      { error: 'Student code and password are required.' },
      { status: 400 }
    )
  }

  // Step 1: Look up student by student_code
  const studentRes = await supabase
    .from('students')
    .select('id, login_email, is_login_enabled, must_change_password, account_status')
    .eq('student_code', studentCode)
    .maybeSingle()

  const studentData = studentRes.data
  const studentError = studentRes.error

  if (studentError || !studentData) {
    return NextResponse.json({ error: 'Invalid student code.' }, { status: 401 })
  }

  if (!studentData.is_login_enabled || studentData.account_status !== 'ACTIVE') {
    return NextResponse.json(
      { error: 'Login is disabled for this account. Contact the institute.' },
      { status: 403 }
    )
  }

  if (!studentData.login_email) {
    return NextResponse.json(
      { error: 'No login account set up for this student yet.' },
      { status: 403 }
    )
  }

  // Step 2: Sign in with the mapped email — server client writes session cookie
  const authRes = await supabase.auth.signInWithPassword({
    email: studentData.login_email,
    password,
  })

  const authData = authRes.data
  const authError = authRes.error

  if (authError || !authData.session) {
    return NextResponse.json({ error: 'Incorrect password.' }, { status: 401 })
  }

  return NextResponse.json({
    access_token: authData.session.access_token,
    refresh_token: authData.session.refresh_token,
    must_change_password: studentData.must_change_password,
  })
}
