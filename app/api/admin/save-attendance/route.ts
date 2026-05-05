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

  const { records } = await req.json()
  if (!Array.isArray(records) || records.length === 0)
    return NextResponse.json({ error: 'No records provided' }, { status: 400 })

  const service = createServiceClient()
  const { error } = await service
    .from('attendance')
    .upsert(records, { onConflict: 'student_id,batch_id,date,subject' })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}