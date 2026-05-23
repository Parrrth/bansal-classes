// lib/storage/deleteStorageFile.ts
// Safely deletes a single file from a Supabase Storage bucket.
// Extracts the storage path from a full public URL.
// Safe to call with null/undefined — no-ops silently.

import { createServiceClient } from '@/lib/supabase/server'

/**
 * Given a full public URL like:
 *   https://xxx.supabase.co/storage/v1/object/public/institute-assets/institute/logos/foo.jpg
 * extracts the storage path:  institute/logos/foo.jpg
 * and deletes it from the given bucket.
 *
 * Returns true if deleted (or file didn't exist), false if an unexpected error occurred.
 */
export async function deleteStorageFile(
  bucket: string,
  publicUrlOrPath: string | null | undefined
): Promise<boolean> {
  if (!publicUrlOrPath) return true

  // Extract path: everything after /object/public/<bucket>/
  const marker = `/object/public/${bucket}/`
  const markerIdx = publicUrlOrPath.indexOf(marker)
  const storagePath = markerIdx >= 0
    ? publicUrlOrPath.slice(markerIdx + marker.length)
    : publicUrlOrPath   // caller passed a raw path already

  if (!storagePath) return true

  try {
    const svc = createServiceClient()
    const { error } = await svc.storage.from(bucket).remove([storagePath])
    if (error) {
      // Supabase returns an error for 'not found' — treat as success
      if (error.message?.toLowerCase().includes('not found')) return true
      console.error(`[deleteStorageFile] Failed to delete ${bucket}/${storagePath}:`, error.message)
      return false
    }
    return true
  } catch (err) {
    console.error('[deleteStorageFile] Unexpected error:', err)
    return false
  }
}
