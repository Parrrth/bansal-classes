// app/api/student/announcements/route.ts
// Fetches announcements relevant to the authenticated student and records a
// bulk read-receipt for every announcement returned (upsert — safe to call repeatedly).
import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { studentBlocked } from '@/lib/tenantAccess'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const service = createServiceClient()

    // Resolve student row
    const { data: studentRow } = await service
      .from('students')
      .select('id, batch_id, tenant_id')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!studentRow)
      return NextResponse.json({ error: 'Student record not found.' }, { status: 403 })
    const blocked = await studentBlocked(service, studentRow.tenant_id, 'announcements')
    if (blocked) return NextResponse.json({ error: blocked.error }, { status: blocked.status })

    const now = new Date().toISOString()

    // Fetch published, non-expired announcements for:
    //   target_role = 'all'  OR  target_role = 'student'
    //   AND (target_batch_id is null OR target_batch_id = student's batch)
    const { data: announcements, error } = await service
      .from('announcements')
      .select('id, title, body, is_pinned, created_at, target_role, target_batch_id, created_by, admins:created_by(name)')
      .eq('tenant_id', studentRow.tenant_id)
      .eq('is_draft', false)
      .in('target_role', ['all', 'student'])
      .or(studentRow.batch_id
        ? `target_batch_id.is.null,target_batch_id.eq.${studentRow.batch_id}`
        : 'target_batch_id.is.null')
      .or(`expires_at.is.null,expires_at.gte.${now}`)
      .lte('publish_at', now)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(50)

    if (error) {
      console.error('[student/announcements] fetch error:', error.message)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const items = announcements ?? []

    // ── Record read-receipts (bulk upsert, ignore conflicts) ─────────────────
    if (items.length > 0) {
      const reads = items.map(a => ({
        announcement_id: a.id,
        student_id:      studentRow.id,
        tenant_id:       studentRow.tenant_id,
        read_at:         now,
      }))

      service
        .from('announcement_reads')
        .upsert(reads, { onConflict: 'announcement_id,student_id', ignoreDuplicates: true })
        .then(({ error: readErr }) => {
          if (readErr) console.error('[student/announcements] read-receipt error:', readErr.message)
        })
    }

    // Flatten the joined admin name
    const formatted = items.map(a => ({
      ...a,
      body: a.body ?? '',
      target_audience: a.target_batch_id ? 'batch' : 'all',
      admin: Array.isArray(a.admins)
        ? (a.admins[0] ?? null)
        : (a.admins ?? null),
      admins: undefined,
    }))

    return NextResponse.json(formatted)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[student/announcements] unexpected:', msg)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
