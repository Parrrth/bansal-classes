// app/api/public/register-status/route.ts
// Returns whether student self-registration is currently open for this tenant.
// Public endpoint – no auth required.

import { NextResponse } from 'next/server'
import { getPublicConfig } from '@/lib/tenantConfig'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    return NextResponse.json({ enabled: !!(await getPublicConfig()).allow_student_self_register })
  } catch {
    return NextResponse.json({ enabled: false })
  }
}
