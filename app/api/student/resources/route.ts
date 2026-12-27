// app/api/student/resources/route.ts
// Lists the study resources the signed-in student may see, with signed download URLs.
// Visible = same tenant AND not restricted to a batch other than the student's.
// The restriction can sit on the resource itself or on its folder.
import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { studentBlocked } from '@/lib/tenantAccess'

export const dynamic = 'force-dynamic'

const BUCKET = 'resources'
const URL_TTL_SECONDS = 60 * 60

type FolderRef = { name: string; batch_id: string | null }

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const service = createServiceClient()

    const { data: student } = await service
      .from('students')
      .select('id, batch_id, tenant_id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (!student)
      return NextResponse.json({ error: 'Student record not found.' }, { status: 403 })
    const blocked = await studentBlocked(service, student.tenant_id, 'resources')
    if (blocked) return NextResponse.json({ error: blocked.error }, { status: blocked.status })

    const { data, error } = await service
      .from('resources')
      .select('id, title, description, subject, type, file_path, file_size, batch_id, created_at, resource_folders(name, batch_id)')
      .eq('tenant_id', student.tenant_id)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('[student/resources] fetch error:', error.message)
      return NextResponse.json({ error: 'Could not load resources.' }, { status: 500 })
    }

    const visible = (data ?? [])
      .map(r => ({ ...r, folder: r.resource_folders as unknown as FolderRef | null }))
      .filter(r =>
        (!r.batch_id || r.batch_id === student.batch_id) &&
        (!r.folder?.batch_id || r.folder.batch_id === student.batch_id)
      )

    if (visible.length === 0) return NextResponse.json([])

    const { data: signed, error: signErr } = await service.storage
      .from(BUCKET)
      .createSignedUrls(visible.map(r => r.file_path), URL_TTL_SECONDS)

    if (signErr) {
      console.error('[student/resources] signing error:', signErr.message)
      return NextResponse.json({ error: 'Could not load resources.' }, { status: 500 })
    }

    const urlByPath = new Map((signed ?? []).map(s => [s.path, s.signedUrl]))

    return NextResponse.json(
      visible.map(r => ({
        id:           r.id,
        title:        r.title,
        description:  r.description,
        subject:      r.subject ?? r.folder?.name ?? null,
        category:     r.type,
        file_url:     urlByPath.get(r.file_path) || null,
        file_type:    r.file_path.split('.').pop()?.toLowerCase() ?? null,
        file_size_kb: r.file_size ? Math.max(1, Math.round(r.file_size / 1024)) : null,
        created_at:   r.created_at,
      }))
    )
  } catch (err) {
    console.error('[student/resources] unexpected:', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
