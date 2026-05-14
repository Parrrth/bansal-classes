// lib/cms/cmsData.ts
// Server-side CMS data access functions.
// Import ONLY in API routes (route.ts) or Server Components — never in client.

import { createClient } from '@supabase/supabase-js'
import type { CmsPage, CmsPageVersion, CmsPageWithContent } from './types'
import type { CmsBlock } from './blockTypes'

// ── Clients ────────────────────────────────────────────────────────

const serviceClient = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

const anonClient = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

// ── Read helpers (public-safe) ────────────────────────────────────

/**
 * Get the published content_json for a slug.
 * Used by the public page renderer (SSG/ISR).
 * Returns null if the page doesn't exist or isn't published.
 */
export async function getPublishedContent(
  tenantId: string,
  slug: string
): Promise<{ page: CmsPage; blocks: CmsBlock[] } | null> {
  const sb = anonClient()

  const { data: page, error } = await sb
    .from('cms_pages')
    .select('*, current_version:cms_page_versions!cms_pages_current_version_id_fkey(*)')
    .eq('tenant_id', tenantId)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle()

  if (error || !page) return null

  const version = (page as CmsPageWithContent).current_version
  const blocks: CmsBlock[] = Array.isArray(version?.content_json)
    ? (version.content_json as CmsBlock[])
    : []

  return { page, blocks }
}

/**
 * List all CMS pages for a tenant (admin use).
 */
export async function listCmsPages(tenantId: string): Promise<CmsPage[]> {
  const sb = serviceClient()
  const { data, error } = await sb
    .from('cms_pages')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('sort_order')

  if (error) throw new Error(`listCmsPages: ${error.message}`)
  return (data ?? []) as CmsPage[]
}

/**
 * Get a single page with its current version joined.
 */
export async function getCmsPage(
  tenantId: string,
  pageId: string
): Promise<CmsPageWithContent | null> {
  const sb = serviceClient()
  const { data, error } = await sb
    .from('cms_pages')
    .select('*, current_version:cms_page_versions!cms_pages_current_version_id_fkey(*)')
    .eq('tenant_id', tenantId)
    .eq('id', pageId)
    .maybeSingle()

  if (error) throw new Error(`getCmsPage: ${error.message}`)
  return data as CmsPageWithContent | null
}

/**
 * Get version history for a page (newest first, max 20).
 */
export async function getPageVersions(
  pageId: string,
  limit = 20
): Promise<CmsPageVersion[]> {
  const sb = serviceClient()
  const { data, error } = await sb
    .from('cms_page_versions')
    .select('id, version_number, change_summary, is_published_snapshot, created_by_admin_id, created_at')
    .eq('page_id', pageId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw new Error(`getPageVersions: ${error.message}`)
  return (data ?? []) as CmsPageVersion[]
}

// ── Write helpers (service role, server-only) ────────────────────────

/**
 * Save a draft version.
 * Creates a new version row; does NOT change current_version_id.
 * Returns the new version.
 */
export async function saveDraft(input: {
  pageId: string
  tenantId: string
  blocks: CmsBlock[]
  adminId: string
  changeSummary?: string
}): Promise<CmsPageVersion> {
  const sb = serviceClient()
  const { data, error } = await sb
    .from('cms_page_versions')
    .insert({
      page_id:             input.pageId,
      tenant_id:           input.tenantId,
      content_json:        input.blocks,
      change_summary:      input.changeSummary ?? 'Draft saved',
      is_published_snapshot: false,
      created_by_admin_id: input.adminId,
    })
    .select()
    .single()

  if (error) throw new Error(`saveDraft: ${error.message}`)
  return data as CmsPageVersion
}

/**
 * Publish a version.
 * 1. Creates a new version row marked is_published_snapshot = true.
 * 2. Updates the page's current_version_id and status = 'published'.
 * Returns the new published version.
 */
export async function publishPage(input: {
  pageId: string
  tenantId: string
  blocks: CmsBlock[]
  adminId: string
  changeSummary?: string
  seoTitle?: string
  seoDescription?: string
}): Promise<CmsPageVersion> {
  const sb = serviceClient()

  // Step A: insert new version
  const { data: version, error: vErr } = await sb
    .from('cms_page_versions')
    .insert({
      page_id:               input.pageId,
      tenant_id:             input.tenantId,
      content_json:          input.blocks,
      change_summary:        input.changeSummary ?? 'Published',
      is_published_snapshot: true,
      created_by_admin_id:   input.adminId,
    })
    .select()
    .single()

  if (vErr) throw new Error(`publishPage (version insert): ${vErr.message}`)

  // Step B: update page pointer
  const updatePayload: Partial<CmsPage> & Record<string, unknown> = {
    current_version_id: version.id,
    status: 'published',
  }
  if (input.seoTitle       !== undefined) updatePayload.seo_title       = input.seoTitle
  if (input.seoDescription !== undefined) updatePayload.seo_description = input.seoDescription

  const { error: pErr } = await sb
    .from('cms_pages')
    .update(updatePayload)
    .eq('id', input.pageId)
    .eq('tenant_id', input.tenantId)

  if (pErr) throw new Error(`publishPage (page update): ${pErr.message}`)

  return version as CmsPageVersion
}

/**
 * Rollback: point current_version_id to a previous version.
 * Creates a NEW version row (copy of the old snapshot) so the
 * history remains linear and append-only.
 */
export async function rollbackToVersion(input: {
  pageId: string
  tenantId: string
  targetVersionId: string
  adminId: string
}): Promise<CmsPageVersion> {
  const sb = serviceClient()

  // Fetch the target version to copy its blocks
  const { data: target, error: fetchErr } = await sb
    .from('cms_page_versions')
    .select('content_json, version_number')
    .eq('id', input.targetVersionId)
    .eq('page_id', input.pageId)
    .single()

  if (fetchErr || !target) throw new Error('rollbackToVersion: target version not found')

  return publishPage({
    pageId:        input.pageId,
    tenantId:      input.tenantId,
    blocks:        target.content_json as CmsBlock[],
    adminId:       input.adminId,
    changeSummary: `Rolled back to v${target.version_number}`,
  })
}

/**
 * Prune old versions, keeping the most recent N per page.
 * Call this after publishPage() to prevent unbounded growth.
 * Default: keep last 10 versions.
 *
 * FIX: use Supabase `in` filter with a plain UUID array instead of
 * manual SQL string interpolation (avoids injection risk and quoting bugs).
 */
export async function pruneOldVersions(
  pageId: string,
  keepCount = 10
): Promise<void> {
  const sb = serviceClient()

  // Get the IDs of the versions we want to KEEP (newest first)
  const { data: toKeep } = await sb
    .from('cms_page_versions')
    .select('id')
    .eq('page_id', pageId)
    .order('created_at', { ascending: false })
    .limit(keepCount)

  if (!toKeep || toKeep.length < keepCount) return

  const keepIds = toKeep.map(v => v.id)

  // FIX: use the Supabase PostgREST `not.in` filter with a proper array,
  // not a hand-rolled SQL string — safe and works correctly with UUIDs.
  await sb
    .from('cms_page_versions')
    .delete()
    .eq('page_id', pageId)
    .not('id', 'in', `(${keepIds.join(',')})`)
}
