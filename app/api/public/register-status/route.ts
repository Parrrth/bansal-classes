// app/api/public/register-status/route.ts
// Returns whether student self-registration is currently open for this tenant.
// Public endpoint – no auth required.

import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = createServiceClient()
    const { data, error } = await supabase
      .from('tenant_settings')
      .select('allow_student_self_register')
      .limit(1)
      .single()

    if (error || !data) {
      return NextResponse.json({ enabled: false })
    }

    return NextResponse.json({ enabled: !!data.allow_student_self_register })
  } catch {
    return NextResponse.json({ enabled: false })
  }
}
