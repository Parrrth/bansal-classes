// app/api/public/register/route.ts
// Student self-registration API.
// 1. Checks allow_student_self_register flag.
// 2. Creates Supabase auth user.
// 3. Inserts guardian row.
// 4. Inserts student row (account_status = 'PENDING', must_change_password = false).
// Uses service-role client throughout to bypass RLS.

import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getPublicTenantId } from '@/lib/tenantConfig'

export const dynamic = 'force-dynamic'

function generateStudentCode(): string {
  const year = new Date().getFullYear().toString().slice(-2)
  const rand = Math.floor(10000 + Math.random() * 90000)
  return `STU${year}${rand}`
}

function validateBody(body: Record<string, unknown>) {
  const required = ['name', 'email', 'phone', 'password', 'guardianName', 'guardianPhone', 'classLevel']
  for (const field of required) {
    if (!body[field] || String(body[field]).trim() === '') {
      return `${field} is required`
    }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.email))) return 'Invalid email address'
  if (String(body.password).length < 8) return 'Password must be at least 8 characters'
  const classNum = Number(body.classLevel)
  if (isNaN(classNum) || classNum < 1 || classNum > 12) return 'Invalid class level'
  return null
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as Record<string, unknown>

    const validationError = validateBody(body)
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 })
    }

    const supabase = createServiceClient()

    // ── 1. Check feature flag
    const publicTenantId = await getPublicTenantId()
    if (!publicTenantId) {
      return NextResponse.json({ error: 'No institute was found at this address.' }, { status: 404 })
    }
    const { data: settings, error: settingsError } = await supabase
      .from('tenant_settings')
      .select('id, allow_student_self_register, maintenance_mode')
      .eq('id', publicTenantId)
      .single()

    if (settingsError || !settings) {
      return NextResponse.json({ error: 'Institute configuration not found.' }, { status: 500 })
    }

    if (!settings.allow_student_self_register || settings.maintenance_mode) {
      return NextResponse.json({ error: 'Student self-registration is not currently open.' }, { status: 403 })
    }

    const tenantId: string = settings.id

    // ── 2. Create Supabase auth user
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: String(body.email).trim().toLowerCase(),
      password: String(body.password),
      email_confirm: true, // skip email confirmation for institute-managed flow
      user_metadata: { name: String(body.name).trim(), role: 'student' },
    })

    if (authError || !authData.user) {
      if (authError?.code === 'email_exists' || /already (been )?registered/i.test(authError?.message ?? '')) {
        return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 })
      }
      return NextResponse.json({ error: authError?.message ?? 'Failed to create account.' }, { status: 500 })
    }

    const authUserId = authData.user.id

    // ── 3. Insert guardian
    const { data: guardian, error: guardianError } = await supabase
      .from('guardians')
      .insert({
        full_name: String(body.guardianName).trim(),
        phone_whatsapp: String(body.guardianPhone).trim(),
        relation: String(body.guardianRelation || 'Guardian'),
        tenant_id: tenantId,
      })
      .select('id')
      .single()

    if (guardianError || !guardian) {
      // Rollback auth user
      await supabase.auth.admin.deleteUser(authUserId)
      return NextResponse.json({ error: 'Failed to save guardian information.' }, { status: 500 })
    }

    // ── 4. Insert student row
    const studentCode = generateStudentCode()
    const { error: studentError } = await supabase
      .from('students')
      .insert({
        auth_user_id: authUserId,
        name: String(body.name).trim(),
        login_email: String(body.email).trim().toLowerCase(),
        email: String(body.email).trim().toLowerCase(),
        phone: String(body.phone).trim(),
        dob: body.dob ? String(body.dob) : null,
        gender: body.gender ? String(body.gender) : null,
        address: body.address ? String(body.address).trim() : null,
        guardian_id: guardian.id,
        parent_phone_whatsapp: String(body.guardianPhone).trim(),
        class_level: Number(body.classLevel),
        stream: body.stream ? String(body.stream) : null,
        school_name: body.schoolName ? String(body.schoolName).trim() : null,
        student_code: studentCode,
        is_active: false,       // inactive until admin approves
        account_status: 'PENDING',
        is_login_enabled: false, // disabled until admin activates
        must_change_password: false,
        is_temp_password: false,
        tenant_id: tenantId,
      })

    if (studentError) {
      // Rollback both
      await supabase.auth.admin.deleteUser(authUserId)
      await supabase.from('guardians').delete().eq('id', guardian.id)
      return NextResponse.json({ error: 'Failed to save student profile.' }, { status: 500 })
    }

    return NextResponse.json({ success: true, studentCode }, { status: 201 })

  } catch (err) {
    console.error('[register] unexpected error:', err)
    return NextResponse.json({ error: 'Unexpected error. Please try again.' }, { status: 500 })
  }
}
