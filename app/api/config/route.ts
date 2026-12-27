// GET /api/config — public. Browser-safe settings of the signed-in user's institute,
// or of the public website when nobody is signed in.
import { NextResponse } from 'next/server'
import { getRequestConfig } from '@/lib/tenantConfig'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    return NextResponse.json(await getRequestConfig(), { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (err) {
    console.error('[GET /api/config]', err)
    return NextResponse.json({ error: 'Could not load settings.' }, { status: 500 })
  }
}
