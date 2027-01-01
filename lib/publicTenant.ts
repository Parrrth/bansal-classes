// lib/publicTenant.ts
// Decides which institute a web address belongs to:
//   xyz.<ROOT_DOMAIN>  → the institute whose slug is "xyz"
//   any other address  → the main institute (the oldest one)
// ROOT_DOMAIN is an environment variable, e.g. "yoursite.com". Until it is set, every address
// shows the main institute. xyz.localhost always works, for testing.
// No next/headers here, so proxy.ts can use it. Server-side only: pass a service-role client.
import type { SupabaseClient } from '@supabase/supabase-js'

/** Names that must stay free for the platform itself. */
const RESERVED_SLUGS = new Set([
  'www', 'app', 'api', 'admin', 'superadmin', 'mail', 'smtp', 'ftp', 'cdn', 'static', 'assets',
  'status', 'help', 'support', 'blog', 'portal', 'login', 'dashboard', 'staging', 'dev', 'test',
])

/** ROOT_DOMAIN without a scheme, port, path or leading "www.". */
export function rootDomain(): string | null {
  const raw = process.env.ROOT_DOMAIN?.trim().toLowerCase()
  return raw?.replace(/^https?:\/\//, '').replace(/[:/].*$/, '').replace(/^www\./, '') || null
}

/** Why a slug cannot be used as a web address, or null when it is fine. */
export function slugProblem(slug: string): string | null {
  if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(slug)) {
    return 'Web address must be 1 to 63 lowercase letters, numbers or hyphens, and cannot start or end with a hyphen.'
  }
  return RESERVED_SLUGS.has(slug) ? `"${slug}" is reserved. Please choose another web address.` : null
}

/** The institute part of an address, or null when it is the main address. */
export function slugFromHost(host: string | null | undefined): string | null {
  const name = (host ?? '').trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '')
  for (const root of [rootDomain(), 'localhost']) {
    if (root && name.endsWith(`.${root}`)) {
      const sub = name.slice(0, -root.length - 1)
      return sub === 'www' ? null : sub
    }
  }
  return null
}

export type PublicTenant = {
  id: string; deactivated_at?: string | null; maintenance_mode: boolean | null; landing_page_enabled: boolean | null
}

/**
 * Institute that owns the given address, or null when no institute has it. Never falls back to
 * the main institute for an unknown name: that would send applications to the wrong inbox.
 * Throws when the lookup itself fails, so an outage is not mistaken for a missing institute.
 */
export async function findPublicTenant(service: SupabaseClient, host: string | null | undefined): Promise<PublicTenant | null> {
  const slug = slugFromHost(host)
  // '*', so a column missing from an older database cannot take the site down
  const table = service.from('tenant_settings').select('*')
  const { data, error } = await (slug ? table.eq('slug', slug) : table)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle<PublicTenant>()
  if (error) throw new Error(`Institute lookup failed: ${error.message}`)
  return data
}

/** Its id, or null when there is none or it is inactive: an inactive institute has no website and takes no applications. */
export async function findPublicTenantId(service: SupabaseClient, host: string | null | undefined): Promise<string | null> {
  const tenant = await findPublicTenant(service, host)
  return tenant && !tenant.deactivated_at ? tenant.id : null
}
