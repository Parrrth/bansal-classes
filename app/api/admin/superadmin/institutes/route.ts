// GET /api/admin/superadmin/institutes — platform team only. Every institute, its address and superadmin.
import { NextResponse } from 'next/server'
import { requirePlatformOwner } from '@/lib/requireAdmin'
import { createServiceClient } from '@/lib/supabase/server'
import { instituteUrl } from '@/lib/tenantConfig'
import { rootDomain } from '@/lib/publicTenant'
import { platformInstituteIds } from '@/lib/instituteRemoval'

export async function GET() {
  const { admin, error, status } = await requirePlatformOwner()
  if (!admin) return NextResponse.json({ error }, { status })

  const service = createServiceClient()
  const [tenants, superadmins, platformIds] = await Promise.all([
    service.from('tenant_settings').select('*').order('created_at', { ascending: true }),
    service.from('admins').select('id, name, email, tenant_id, must_change_password').eq('role', 'superadmin'),
    platformInstituteIds(service),
  ])
  const dbError = tenants.error ?? superadmins.error
  if (dbError) return NextResponse.json({ error: dbError.message }, { status: 500 })

  return NextResponse.json({
    rootDomain: rootDomain(),
    institutes: tenants.data!.map((t, i) => {
      const head = superadmins.data!.find(a => a.tenant_id === t.id)
      return {
        id: t.id, name: t.name, slug: t.slug,
        inactiveSince: t.deactivated_at ?? null,
        // The main website and the platform team's own institute always stay
        locked: i === 0 || platformIds.has(t.id),
        // Until a domain is set, only the main (oldest) institute can be visited
        url: i === 0 || (rootDomain() && t.slug) ? instituteUrl(t.slug) : null,
        superadmin: head
          ? { name: head.name, email: head.email, waiting: head.must_change_password, you: head.id === admin.id }
          : null,
      }
    }),
  })
}
