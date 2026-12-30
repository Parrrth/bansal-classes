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
 */
export async function getPublishedContent(
  tenantId: string,
  slug: string
): Promise<{ page: CmsPage; blocks: CmsBlock[] } | null> {
  const sb = anonClient()

  const { data: page, error: pageError } = await sb
    .from('cms_pages')
    .select('id, tenant_id, slug, title, status, current_version_id, seo_title, seo_description, og_image_url, is_system_page, sort_order, created_at, updated_at')
    .eq('tenant_id', tenantId)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle()

  if (pageError || !page) return null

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
 * Create a new custom CMS page for a tenant.
 * Throws if the slug already exists for that tenant.
 */
export async function createCmsPage(input: {
  tenantId: string
  title: string
  slug: string
}): Promise<CmsPage> {
  const sb = serviceClient()

  // Slug collision check
  const { data: existing } = await sb
    .from('cms_pages')
    .select('id')
    .eq('tenant_id', input.tenantId)
    .eq('slug', input.slug)
    .maybeSingle()

  if (existing) throw new Error(`A page with slug "${input.slug}" already exists.`)

  const { data, error } = await sb
    .from('cms_pages')
    .insert({
      tenant_id:      input.tenantId,
      title:          input.title,
      slug:           input.slug,
      status:         'draft',
      is_system_page: false,
      sort_order:     999,
    })
    .select()
    .single()

  if (error) throw new Error(`createCmsPage: ${error.message}`)
  return data as CmsPage
}

/**
 * Permanently delete a page and its version history.
 * Includes the built-in (system) pages: the public menus only list pages that exist,
 * and a page can be created again at the same slug. Returns the deleted page, or null if it does not exist.
 */
export async function deleteCmsPage(tenantId: string, pageId: string): Promise<CmsPage | null> {
  const sb = serviceClient()
  const { data: page, error } = await sb
    .from('cms_pages').select('*').eq('tenant_id', tenantId).eq('id', pageId).maybeSingle()
  if (error) throw new Error(`deleteCmsPage: ${error.message}`)
  if (!page) return null

  // The page and its versions reference each other, so unlink before deleting
  const steps = [
    () => sb.from('cms_pages').update({ current_version_id: null, status: 'archived' }).eq('id', pageId).eq('tenant_id', tenantId),
    () => sb.from('cms_page_versions').delete().eq('page_id', pageId).eq('tenant_id', tenantId),
    () => sb.from('cms_pages').delete().eq('id', pageId).eq('tenant_id', tenantId),
  ]
  for (const step of steps) {
    const { error: stepError } = await step()
    if (stepError) throw new Error(`deleteCmsPage: ${stepError.message}`)
  }
  return page as CmsPage
}

/**
 * Get a single page with its current version joined.
 */
export async function getCmsPage(
  tenantId: string,
  pageId: string
): Promise<CmsPageWithContent | null> {
  const sb = serviceClient()

  const { data: page, error: pageError } = await sb
    .from('cms_pages')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('id', pageId)
    .maybeSingle()

  if (pageError) throw new Error(`getCmsPage: ${pageError.message}`)
  if (!page) return null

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

/** Content of one version, or of the newest one (draft or published) when no version is named. */
export async function getVersionContent(tenantId: string, pageId: string, versionId?: string): Promise<CmsPageVersion | null> {
  const versions = serviceClient().from('cms_page_versions').select('*').eq('tenant_id', tenantId).eq('page_id', pageId)
  const { data, error } = await (versionId ? versions.eq('id', versionId) : versions)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(`getVersionContent: ${error.message}`)
  return data as CmsPageVersion | null
}

// ── Write helpers (service role, server-only) ────────────────────────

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
      page_id:               input.pageId,
      tenant_id:             input.tenantId,
      content_json:          input.blocks,
      change_summary:        input.changeSummary ?? 'Draft saved',
      is_published_snapshot: false,
      created_by_admin_id:   input.adminId,
    })
    .select()
    .single()

  if (error) throw new Error(`saveDraft: ${error.message}`)
  return data as CmsPageVersion
}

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
