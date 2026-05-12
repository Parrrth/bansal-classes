'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useStudent } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()

type Folder   = { id: string; name: string; type: string; batch_id: string | null }
type Resource = {
  id: string; folder_id: string; title: string; description: string | null
  file_path: string; file_type: string | null; file_size: number | null; created_at: string
}

function fileIcon(type: string | null) {
  if (!type) return '📄'
  if (type.includes('pdf'))   return '📋'
  if (type.includes('image')) return '🖼️'
  if (type.includes('video')) return '🎥'
  if (type.includes('sheet') || type.includes('excel') || type.includes('csv')) return '📊'
  if (type.includes('word') || type.includes('document')) return '📝'
  if (type.includes('zip') || type.includes('rar')) return '🗂️'
  return '📄'
}

function formatSize(bytes: number | null) {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000

export default function ResourcesPage() {
  const student = useStudent()
  const { config } = useGlobalConfig()
  const secondaryColor = config?.secondary_color ?? '#059669'

  const [folders,   setFolders]   = useState<Folder[]>([])
  const [resources, setResources] = useState<Resource[]>([])
  const [loading,   setLoading]   = useState(true)
  const [error,     setError]     = useState<string | null>(null)
  const [search,    setSearch]    = useState('')
  const [activeFolder, setActiveFolder] = useState<string>('all')
  const [preview,   setPreview]   = useState<{ url: string; type: string | null; title: string } | null>(null)
  const [loadingId, setLoadingId] = useState<string | null>(null)

  useEffect(() => {
    if (!student) return
    Promise.all([
      supabase.from('resource_folders')
        .select('id, name, type, batch_id')
        .or(`type.eq.general,batch_id.eq.${student.batch_id ?? '00000000-0000-0000-0000-000000000000'}`),
      supabase.from('resources')
        .select('id, folder_id, title, description, file_path, file_type, file_size, created_at')
        .order('created_at', { ascending: false }),
    ]).then(([{ data: fData, error: fErr }, { data: rData, error: rErr }]) => {
      if (fErr || rErr) { setError('Could not load resources. Please refresh.'); setLoading(false); return }
      setFolders((fData ?? []) as Folder[])
      setResources((rData ?? []) as Resource[])
      setLoading(false)
    })
  }, [student])

  const folderIds = useMemo(() => new Set(folders.map(f => f.id)), [folders])

  const filtered = useMemo(() => resources.filter(r => {
    if (!folderIds.has(r.folder_id)) return false
    if (activeFolder !== 'all' && r.folder_id !== activeFolder) return false
    if (search && !r.title.toLowerCase().includes(search.toLowerCase())) return false
    return true
  }), [resources, folderIds, activeFolder, search])

  async function handleOpen(r: Resource) {
    const canPreview = r.file_type?.includes('pdf') || r.file_type?.includes('image')
    setLoadingId(r.id)
    const { data } = await supabase.storage
      .from('resources')
      .createSignedUrl(r.file_path, 60 * 60)
    setLoadingId(null)
    if (!data?.signedUrl) return
    if (canPreview) {
      setPreview({ url: data.signedUrl, type: r.file_type, title: r.title })
    } else {
      window.open(data.signedUrl, '_blank')
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse max-w-3xl mx-auto">
        <div className="h-10 bg-gray-200 rounded-full" />
        <div className="h-64 bg-gray-200 rounded-xl" />
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <h1 className="text-xl font-bold text-gray-900">Resources</h1>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700">⚠️ {error}</div>
      )}

      {/* Search */}
      <input
        type="text"
        placeholder="🔍 Search resources…"
        value={search}
        onChange={e => setSearch(e.target.value)}
        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none"
        onFocus={e => (e.target.style.boxShadow = `0 0 0 2px ${secondaryColor}40`)}
        onBlur={e => (e.target.style.boxShadow = '')}
      />

      {/* Folder tabs */}
      {folders.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setActiveFolder('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
              activeFolder === 'all' ? 'text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
            style={activeFolder === 'all' ? { background: secondaryColor } : {}}>
            All
          </button>
          {folders.map(f => (
            <button key={f.id} onClick={() => setActiveFolder(f.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                activeFolder === f.id ? 'text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
              style={activeFolder === f.id ? { background: secondaryColor } : {}}>
              {f.type === 'batch' ? '📚' : '📂'} {f.name}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center">
          <span className="text-5xl mb-4">📚</span>
          <h3 className="text-base font-semibold text-gray-800">{search ? 'No results found' : 'No materials yet'}</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-xs">
            {search ? 'Try a different search term' : 'Your teacher will upload study materials here'}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="divide-y divide-gray-50">
            {filtered.map(r => {
              const isNew = new Date(r.created_at) > new Date(Date.now() - SEVEN_DAYS)
              return (
                <div key={r.id} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition">
                  <span className="text-2xl flex-shrink-0">{fileIcon(r.file_type)}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-gray-900 truncate">{r.title}</p>
                      {isNew && (
                        <span className="text-[10px] font-semibold bg-green-100 text-green-700 px-1.5 py-0.5 rounded flex-shrink-0">New</span>
                      )}
                    </div>
                    {r.description && (
                      <p className="text-xs text-gray-500 truncate">{r.description}</p>
                    )}
                    <p className="text-xs text-gray-400">
                      {new Date(r.created_at).toLocaleDateString('en-IN')}
                      {r.file_size ? ` · ${formatSize(r.file_size)}` : ''}
                    </p>
                  </div>
                  <button
                    onClick={() => handleOpen(r)}
                    disabled={loadingId === r.id}
                    className="flex-shrink-0 text-xs font-semibold px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-100 transition text-gray-700 disabled:opacity-50"
                  >
                    {loadingId === r.id ? '⏳' : r.file_type?.includes('pdf') || r.file_type?.includes('image') ? '👁 View' : '↓ Download'}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* PDF / Image Preview Modal */}
      {preview && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/80" onClick={() => setPreview(null)}>
          <div className="flex items-center justify-between px-4 py-3 bg-gray-900" onClick={e => e.stopPropagation()}>
            <p className="text-sm font-medium text-white truncate max-w-xs">{preview.title}</p>
            <div className="flex items-center gap-2">
              <a
                href={preview.url}
                download
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20 transition"
                onClick={e => e.stopPropagation()}
              >
                ↓ Download
              </a>
              <button
                onClick={() => setPreview(null)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20 transition"
              >
                ✕ Close
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-hidden" onClick={e => e.stopPropagation()}>
            {preview.type?.includes('image') ? (
              <img src={preview.url} alt={preview.title} className="w-full h-full object-contain" />
            ) : (
              <iframe
                src={`https://docs.google.com/viewer?url=${encodeURIComponent(preview.url)}&embedded=true`}
                className="w-full h-full border-0"
                title={preview.title}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
