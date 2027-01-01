// lib/instituteRemoval.ts
// Server-side: what the platform team needs to make an institute inactive or delete it.
// Pass a service-role client.
import type { SupabaseClient } from '@supabase/supabase-js'

const ASSET_FOLDERS = ['logos', 'favicons', 'og', 'og_images', 'banners', 'assets']
const PAGE = 1000

type StoredFiles = { bucket: string; paths: string[] }[]

/** Institutes that hold a platform team login. Closing one would lock the platform team out. */
export async function platformInstituteIds(service: SupabaseClient): Promise<Set<string>> {
  const owners = await service.from('platform_owners').select('admin_id')
  if (owners.error) throw new Error(owners.error.message)
  const admins = await service.from('admins').select('tenant_id').in('id', owners.data.map(o => o.admin_id))
  if (admins.error) throw new Error(admins.error.message)
  return new Set(admins.data.map(a => a.tenant_id))
}

/** Every row of a query, which otherwise stops at 1000. */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(...data!)
    if (data!.length < PAGE) return rows
  }
}

/**
 * The institute's uploaded files. Read this before deleting, while the database still knows them.
 * Files are found by the institute's own ids, never by a saved link: a link can be edited to point
 * at another institute's file.
 */
export async function instituteFiles(service: SupabaseClient, tenantId: string): Promise<StoredFiles> {
  const list = async (bucket: string, folder: string, search?: string) => (await allRows((from, to) =>
    service.storage.from(bucket).list(folder, { limit: to - from + 1, offset: from, search, sortBy: { column: 'name', order: 'asc' } }),
  )).map(file => `${folder}/${file.name}`)

  const [folders, students] = await Promise.all([
    allRows<{ id: string }>((from, to) =>
      service.from('resource_folders').select('id').eq('tenant_id', tenantId).order('id').range(from, to)),
    allRows<{ id: string; profile_image_url: string }>((from, to) =>
      service.from('students').select('id, profile_image_url').eq('tenant_id', tenantId)
        .not('profile_image_url', 'is', null).order('id').range(from, to)),
  ])

  const resources: string[] = []
  for (const folder of folders) resources.push(...await list('resources', folder.id))
  const assets = await Promise.all([
    list('institute-assets', `cms-images/${tenantId}`),
    ...ASSET_FOLDERS.map(folder => list('institute-assets', `institute/${folder}`, tenantId)),
  ])
  const photos = students.flatMap(({ id, profile_image_url }) => {
    const name = profile_image_url.split(/[?#]/)[0].split('/').pop()!
    return name.startsWith(`${id}.`) ? [name] : []
  })
  return [
    { bucket: 'resources', paths: resources },
    { bucket: 'institute-assets', paths: assets.flat() },
    { bucket: 'student-photos', paths: photos },
  ]
}

/** Deletes the files. False when some could not be deleted. */
export async function removeFiles(service: SupabaseClient, files: StoredFiles): Promise<boolean> {
  let ok = true
  for (const { bucket, paths } of files) {
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await service.storage.from(bucket).remove(paths.slice(i, i + 100))
      if (error) {
        ok = false
        console.error(`[removeFiles] ${bucket}:`, error.message)
      }
    }
  }
  return ok
}
