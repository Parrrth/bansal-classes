// /api/admin/superadmin/institutes/[id] — platform team only.
// PATCH  { active }  Inactive closes the website and every login of the institute. All its data stays.
// DELETE { name }    Deletes an inactive institute and everything in it for good. `name` confirms which one.
import { NextRequest, NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { requirePlatformOwner } from '@/lib/requireAdmin'
import { createServiceClient } from '@/lib/supabase/server'
import { instituteFiles, platformInstituteIds, removeFiles } from '@/lib/instituteRemoval'
import { appendAuditLog } from '@/lib/auditLog'
import { dbId } from '@/lib/validation'

export const maxDuration = 60

type Params = { params: Promise<{ id: string }> }
type Institute = { id: string; name: string; slug: string | null; deactivated_at?: string | null }

const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

/** The institute, if the platform team may close it. */
async function closable(service: SupabaseClient, rawId: string): Promise<{ institute: Institute } | { refused: NextResponse }> {
  const id = dbId('').safeParse(rawId)
  const { data: institutes, error } = await service
    .from('tenant_settings').select('*').order('created_at', { ascending: true }).returns<Institute[]>()
  if (error) throw new Error(error.message)
  const institute = id.success ? institutes.find(t => t.id === id.data) : undefined
  if (!institute) return { refused: fail(404, 'Institute not found.') }
  if (institute === institutes[0]) {
    return { refused: fail(409, 'This is the main website, so it cannot be made inactive or deleted.') }
  }
  if ((await platformInstituteIds(service)).has(institute.id)) {
    return { refused: fail(409, 'The platform team signs in through this institute, so it cannot be made inactive or deleted.') }
  }
  return { institute }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const { admin: caller, error, status } = await requirePlatformOwner()
    if (!caller) return fail(status, error)
    const active: unknown = (await req.json().catch(() => null))?.active
    if (typeof active !== 'boolean') return fail(400, 'active must be true or false.')

    const service = createServiceClient()
    const found = await closable(service, (await params).id)
    if ('refused' in found) return found.refused
    const { institute } = found
    if (active === !institute.deactivated_at) return NextResponse.json({ success: true })

    const { error: updateError } = await service
      .from('tenant_settings').update({ deactivated_at: active ? null : new Date().toISOString() }).eq('id', institute.id)
    if (updateError) {
      console.error('[institutes/status]', updateError.message)
      return fail(500, 'Nothing was changed. Has 20270101_institute_status.sql been run in Supabase?')
    }

    await appendAuditLog({
      tenant_id: caller.tenant_id, actor_admin_id: caller.id, actor_type: 'superadmin',
      action_type: active ? 'institute_reactivated' : 'institute_deactivated',
      target_type: 'tenant_settings', target_id: institute.id, target_label: institute.name,
    })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[institutes/status]', err)
    return fail(500, 'Internal server error.')
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const { admin: caller, error, status } = await requirePlatformOwner()
    if (!caller) return fail(status, error)

    const service = createServiceClient()
    const found = await closable(service, (await params).id)
    if ('refused' in found) return found.refused
    const { institute } = found
    if (!institute.deactivated_at) return fail(409, 'Make the institute inactive first.')
    const typed: unknown = (await req.json().catch(() => null))?.name
    if (typeof typed !== 'string' || typed.trim() !== institute.name.trim()) {
      return fail(400, 'The name does not match. Nothing was deleted.')
    }

    // Files first have to be found, but are only removed once the institute is really gone
    const files = await instituteFiles(service, institute.id)
    const { data: deleted, error: deleteError } = await service
      .from('tenant_settings').delete().eq('id', institute.id).not('deactivated_at', 'is', null).select('id')
    if (deleteError) {
      console.error('[institutes/delete]', deleteError.message)
      return fail(500, 'The institute could not be deleted. Nothing was changed.')
    }
    if (deleted.length === 0) return fail(409, 'The institute was changed by someone else. Please refresh the page.')
    const filesRemoved = await removeFiles(service, files)

    await appendAuditLog({
      tenant_id: caller.tenant_id, actor_admin_id: caller.id, actor_type: 'superadmin',
      action_type: 'institute_deleted', target_type: 'tenant_settings', target_id: institute.id,
      target_label: institute.name, metadata: { slug: institute.slug, files_removed: filesRemoved },
    })
    return NextResponse.json({
      success: true,
      message: `${institute.name} was deleted.${filesRemoved ? '' : ' Some of its uploaded files could not be removed from Storage.'}`,
    })
  } catch (err) {
    console.error('[institutes/delete]', err)
    return fail(500, 'Internal server error.')
  }
}
