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
 *
 * FIX: was using !cms_pages_current_version_id_fkey embed hint which
 * doesn't exist in the DB → PostgREST returned 400.
 * Now uses a two-step query: fetch page, then fetch version by ID.
 */
export async function getPublishedContent(
  tenantId: string,
  slug: string
): Promise<{ page: CmsPage; blocks: CmsBlock[] } | null> {
  const sb = anonClient()

  // Step 1: Fetch the page row
  const { data: page, error: pageError } = await sb
    .from('cms_pages')
    .select('id, tenant_id, slug, title, status, current_version_id, seo_title, seo_description, og_image_url, is_system_page, sort_order, created_at, updated_at')
    .eq('tenant_id', tenantId)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle()

  if (pageError || !page) return null

  // Step 2: Fetch the current version if we have a pointer
  let version: CmsPageVersion | null = null
  if (page.current_version_id) {
    const { data: ver } = await sb
      .from('cms_page_versions')
      .select('*')
      .eq('id', page.current_version_id)
      .maybeSingle()
    version = ver ?? null
  }

  const blocks: CmsBlock[] = Array.isArray(version?.content_json)
    ? (version!.content_json as CmsBlock[])
    : []

  return { page: page as CmsPage, blocks }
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
 *
 * FIX: was using !cms_pages_current_version_id_fkey embed hint which
 * doesn't exist in the DB → PostgREST returned 400.
 * Now uses a two-step query: fetch page, then fetch version by ID.
 */
export async function getCmsPage(
  tenantId: string,
  pageId: string
): Promise<CmsPageWithContent | null> {
  const sb = serviceClient()

  // Step 1: Fetch the page row
  const { data: page, error: pageError } = await sb
    .from('cms_pages')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('id', pageId)
    .maybeSingle()

  if (pageError) throw new Error(`getCmsPage: ${pageError.message}`)
  if (!page) return null

  // Step 2: Fetch the current version if we have a pointer
  let current_version: CmsPageVersion | null = null
  if (page.current_version_id) {
    const { data: ver, error: verError } = await sb
      .from('cms_page_versions')
      .select('*')
      .eq('id', page.current_version_id)
      .maybeSingle()
    if (verError) throw new Error(`getCmsPage (version): ${verError.message}`)
    current_version = ver ?? null
  }

  return { ...page, current_version } as CmsPageWithContent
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
 */
export async function pruneOldVersions(
  pageId: string,
  keepCount = 10
): Promise<void> {
  const sb = serviceClient()

  const { data: toKeep } = await sb
    .from('cms_page_versions')
    .select('id')
    .eq('page_id', pageId)
    .order('created_at', { ascending: false })
    .limit(keepCount)

  if (!toKeep || toKeep.length < keepCount) return

  const keepIds = toKeep.map(v => v.id)

  await sb
    .from('cms_page_versions')
    .delete()
    .eq('page_id', pageId)
    .not('id', 'in', `(${keepIds.join(',')})`)
}
