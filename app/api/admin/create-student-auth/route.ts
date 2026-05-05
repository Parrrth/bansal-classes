import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: caller } = await supabase
    .from('users').select('role').eq('auth_user_id', user.id).single()
  if (caller?.role !== 'admin')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { email, password, name, loginId, phone } = await req.json()
  if (!email || !password)
    return NextResponse.json({ error: 'Email and password required' }, { status: 400 })

  const service = createServiceClient()

  const { data: authData, error: authError } = await service.auth.admin.createUser({
    email, password, email_confirm: true,
  })
  if (authError || !authData.user)
    return NextResponse.json({ error: authError?.message ?? 'Auth user creation failed' }, { status: 500 })

  const { error: insertError } = await service.from('users').insert({
    auth_user_id: authData.user.id,
    email,
    name: name ?? '',
    login_id: loginId ?? null,
    phone: phone ?? null,
    role: 'student',
    is_temp_password: true,
    force_password_reset: true,
  })

  if (insertError) {
    await service.auth.admin.deleteUser(authData.user.id)
    return NextResponse.json({ error: insertError.message }, { status: 500 })
  }

  return NextResponse.json({ success: true, userId: authData.user.id })
}