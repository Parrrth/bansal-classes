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

  const { targetAuthUserId, newPassword } = await req.json()
  if (!targetAuthUserId || !newPassword)
    return NextResponse.json({ error: 'targetAuthUserId and newPassword required' }, { status: 400 })

  const service = createServiceClient()
  const { error } = await service.auth.admin.updateUserById(targetAuthUserId, { password: newPassword })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await service.from('users')
    .update({ is_temp_password: true, force_password_reset: true })
    .eq('auth_user_id', targetAuthUserId)

  return NextResponse.json({ success: true })
}