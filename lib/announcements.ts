// lib/announcements.ts
// Shared validation for writes to the `announcements` table.
import type { SupabaseClient } from '@supabase/supabase-js'

export type AnnouncementValues = {
  title?: string
  body?: string
  target_batch_id?: string | null
  is_pinned?: boolean
  is_draft?: boolean
  expires_at?: string | null
}

/** Picks and validates writable columns. Only keys present in the input are returned. */
export function parseAnnouncement(
  input: unknown
): { values: AnnouncementValues; error: null } | { values: null; error: string } {
  if (!input || typeof input !== 'object') return { values: null, error: 'Invalid request body.' }
  const raw = input as Record<string, unknown>
  const values: AnnouncementValues = {}

  for (const key of ['title', 'body'] as const) {
    if (raw[key] === undefined) continue
    const text = typeof raw[key] === 'string' ? raw[key].trim() : ''
    if (!text) return { values: null, error: key === 'title' ? 'Title is required.' : 'Message is required.' }
    values[key] = text
  }
  for (const key of ['is_pinned', 'is_draft'] as const) {
    if (raw[key] !== undefined) values[key] = raw[key] === true
  }
  if (raw.target_batch_id !== undefined)
    values.target_batch_id = raw.target_batch_id ? String(raw.target_batch_id) : null
  if (raw.expires_at !== undefined) {
    if (!raw.expires_at) values.expires_at = null
    else {
      const date = new Date(String(raw.expires_at))
      if (isNaN(date.getTime())) return { values: null, error: 'Invalid expiry date.' }
      values.expires_at = date.toISOString()
    }
  }
  return { values, error: null }
}

export async function batchBelongsToTenant(
  service: SupabaseClient,
  batchId: string,
  tenantId: string
): Promise<boolean> {
  const { data } = await service
    .from('batches')
    .select('id')
    .eq('id', batchId)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  return !!data
}
