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

  const body = await req.json()
  const { id, ...updates } = body

  if (!id) return NextResponse.json({ error: 'Missing settings id' }, { status: 400 })

  // Strip any keys that shouldn't be written directly
  const allowed = [
    'name', 'slug', 'logo_url', 'favicon_url', 'primary_color',
    'address', 'phone', 'email', 'website', 'footer_text',
    'academic_year', 'timezone',
    'feature_timetable', 'feature_exams', 'feature_resources', 'feature_announcements',
  ]
  const safe: Record<string, any> = {}
  allowed.forEach(k => { if (k in updates) safe[k] = updates[k] })
  safe.updated_at = new Date().toISOString()

  const service = createServiceClient()
  const { error } = await service.from('tenant_settings').update(safe).eq('id', id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}