'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useStudent } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type Folder = { id: string; name: string; type: string; batch_id: string | null }
type Resource = {
  id: string
  folder_id: string
  title: string
  description: string | null
  file_path: string
  file_type: string | null
  file_size: number | null
  created_at: string
}

function fmtSize(bytes: number | null) {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function isPreviewable(type: string | null) {
  if (!type) return false
  return type.includes('pdf') || type.startsWith('image/')
}

export default function ResourcesPage() {
  const student = useStudent()
  const config  = useGlobalConfig()
  const accent  = config?.secondary_color ?? '#059669'

  const [folders, setFolders]     = useState<Folder[]>([])
  const [resources, setResources] = useState<Resource[]>([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState<string | null>(null)
  const [activeFolder, setActiveFolder] = useState<string>('all')
  const [search, setSearch]       = useState('')
  const [preview, setPreview]     = useState<{ url: string; type: string | null; title: string } | null>(null)
  const [loadingUrl, setLoadingUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!student) return
    const supabase = createClient()
    Promise.all([
      supabase.from('resource_folders').select('id, name, type, batch_id').or(`type.eq.general,batch_id.eq.${student.batch_id ?? 'null'}`),
      supabase.from('resources').select('id, folder_id, title, description, file_path, file_type, file_size, created_at').order('created_at', { ascending: false }),
    ]).then(([{ data: f }, { data: r }]) => {
      setFolders((f as Folder[]) ?? [])
      setResources((r as Resource[]) ?? [])
      setLoading(false)
    }).catch(() => { setError('Could not load resources.'); setLoading(false) })
  }, [student])

  const folderIds = useMemo(() => new Set(folders.map(f => f.id)), [folders])

  const filtered = useMemo(() => {
    return resources
      .filter(r => folderIds.has(r.folder_id))
      .filter(r => activeFolder === 'all' || r.folder_id === activeFolder)
      .filter(r => !search || r.title.toLowerCase().includes(search.toLowerCase()))
  }, [resources, folderIds, activeFolder, search])

  const isNew = (r: Resource) => new Date(r.created_at) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

  async function handleOpen(r: Resource) {
    setLoadingUrl(r.id)
    const supabase = createClient()
    const { data } = await supabase.storage.from('resources').createSignedUrl(r.file_path, 3600)
    setLoadingUrl(null)
    if (!data?.signedUrl) return
    if (isPreviewable(r.file_type)) {
      setPreview({ url: data.signedUrl, type: r.file_type, title: r.title })
    } else {
      window.open(data.signedUrl, '_blank')
    }
  }

  if (loading) return (
    <div className="space-y-3 max-w-3xl mx-auto">
      {[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-gray-200 rounded-xl animate-pulse" />)}
    </div>
  )

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Study Resources</h1>
        <p className="text-sm text-gray-500 mt-0.5">Notes, PDFs and materials from your teachers</p>
      </div>

      {error && <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700">⚠️ {error}</div>}

      {/* Search */}
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search materials…"
        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 bg-white" />

      {/* Folder tabs */}
      <div className="flex gap-1.5 flex-wrap">
        <button onClick={() => setActiveFolder('all')}
          className={`text-xs px-3 py-1.5 rounded-full font-medium border transition ${
            activeFolder === 'all' ? 'text-white border-transparent' : 'bg-white text-gray-600 border-gray-200'
          }`}
          style={activeFolder === 'all' ? { backgroundColor: accent } : {}}>
          All
        </button>
        {folders.map(f => (
          <button key={f.id} onClick={() => setActiveFolder(f.id)}
            className={`text-xs px-3 py-1.5 rounded-full font-medium border transition ${
              activeFolder === f.id ? 'text-white border-transparent' : 'bg-white text-gray-600 border-gray-200'
            }`}
            style={activeFolder === f.id ? { backgroundColor: accent } : {}}>
            {f.name}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center">
          <span className="text-5xl mb-4">📚</span>
          <h3 className="text-base font-semibold text-gray-800">No materials yet</h3>
          <p className="text-sm text-gray-500 mt-1">Your teacher will upload study materials here</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden divide-y divide-gray-50">
          {filtered.map(r => (
            <div key={r.id} className="flex items-center justify-between px-5 py-3.5 hover:bg-gray-50 transition group">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <span className="text-2xl flex-shrink-0">
                  {r.file_type?.includes('pdf') ? '📄' : r.file_type?.startsWith('image/') ? '🖼️' : '📂'}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-gray-800 truncate">{r.title}</p>
                    {isNew(r) && (
                      <span className="text-xs bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-medium flex-shrink-0">New</span>
                    )}
                  </div>
                  {r.description && <p className="text-xs text-gray-400 truncate">{r.description}</p>}
                  <p className="text-xs text-gray-300">{fmtSize(r.file_size)} · {new Date(r.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}</p>
                </div>
              </div>
              <button
                onClick={() => handleOpen(r)}
                disabled={loadingUrl === r.id}
                className="flex-shrink-0 text-xs font-semibold px-3 py-1.5 rounded-lg border transition text-blue-600 border-blue-200 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 ml-3"
              >
                {loadingUrl === r.id ? '…' : isPreviewable(r.file_type) ? 'Preview' : 'Download'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      {preview && (
        <div className="fixed inset-0 bg-black/70 z-50 flex flex-col" onClick={() => setPreview(null)}>
          <div className="flex items-center justify-between px-5 py-3 bg-gray-900 flex-shrink-0" onClick={e => e.stopPropagation()}>
            <p className="text-sm font-medium text-white truncate max-w-xs">{preview.title}</p>
            <div className="flex items-center gap-3">
              <a href={preview.url} download target="_blank" rel="noopener noreferrer"
                className="text-xs text-white bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg font-medium transition">
                ⬇️ Download
              </a>
              <button onClick={() => setPreview(null)} className="text-white hover:text-gray-300 text-xl">✕</button>
            </div>
          </div>
          <div className="flex-1 overflow-hidden" onClick={e => e.stopPropagation()}>
            {preview.type?.startsWith('image/') ? (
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
