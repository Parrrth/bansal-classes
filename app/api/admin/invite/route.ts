// app/api/admin/invite/route.ts
// DEPRECATED — kept for backward compat but redirects to the new superadmin route.
// The old route had a bug: checked callerAdmin.role !== 'super_admin' but the
// actual enum value in the DB is 'superadmin'. Prefer /api/admin/superadmin/admins/create.
import { NextResponse, type NextRequest } from 'next/server'

export async function POST(request: NextRequest) {
  // Forward to the canonical Step-10 route
  const body = await request.text()
  const res  = await fetch(
    new URL('/api/admin/superadmin/admins/create', request.url),
    {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', cookie: request.headers.get('cookie') ?? '' },
      body,
    }
  )
  const data = await res.json()
  return NextResponse.json(data, { status: res.status })
}
