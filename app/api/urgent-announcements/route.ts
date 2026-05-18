// app/api/urgent-announcements/route.ts
// PUBLIC endpoint — returns all active, non-expired urgent announcements.
// No auth required; RLS on the table enforces the active + expiry filter.

import { NextResponse } from 'next/server'
import { createClient }  from '@supabase/supabase-js'

const svc = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

export async function GET() {
  const { data, error } = await svc
    .from('urgent_announcements')
    .select('id, title, body, severity, target, is_dismissible, expires_at')
    .eq('is_active', true)
    .or('expires_at.is.null,expires_at.gt.' + new Date().toISOString())
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[urgent-announcements] Fetch error:', error.message)
    return NextResponse.json({ announcements: [] })
  }

  return NextResponse.json({ announcements: data ?? [] })
}
