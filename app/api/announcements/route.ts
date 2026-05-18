// app/api/announcements/route.ts
// Public endpoint — NO auth required.
// Returns active, non-expired urgent_announcements for the banner component.
// Uses service-role key so RLS is bypassed safely for public reads.
import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  )

  const now = new Date().toISOString()
  const { data, error } = await supabase
    .from('urgent_announcements')
    .select('id,title,body,severity,target,is_dismissible,expires_at')
    .eq('is_active', true)
    .or(`expires_at.is.null,expires_at.gt.${now}`)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ data: [] })
  return NextResponse.json({ data })
}
