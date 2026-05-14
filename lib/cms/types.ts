// lib/cms/types.ts
// TypeScript types mirroring the CMS Supabase tables.
// Keep in sync with the Step 4 migration schema.

import type { CmsBlock } from './blockTypes'

export type CmsPageStatus = 'draft' | 'published' | 'archived'

export interface CmsPage {
  id: string
  tenant_id: string
  slug: string
  title: string
  status: CmsPageStatus
  current_version_id: string | null
  seo_title: string | null
  seo_description: string | null
  og_image_url: string | null
  is_system_page: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export interface CmsPageVersion {
  id: string
  page_id: string
  tenant_id: string
  version_number: number
  content_json: CmsBlock[]    // typed block array
  change_summary: string | null
  is_published_snapshot: boolean
  created_by_admin_id: string | null
  created_at: string
}

export interface CmsAsset {
  id: string
  tenant_id: string
  storage_path: string
  public_url: string
  file_name: string
  mime_type: string | null
  file_size_kb: number | null
  alt_text: string | null
  uploaded_by: string | null
  created_at: string
}

// Shape returned by getCmsPage() with current version joined
export interface CmsPageWithContent extends CmsPage {
  current_version: CmsPageVersion | null
}
