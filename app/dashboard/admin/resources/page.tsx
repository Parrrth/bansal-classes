// app/dashboard/admin/resources/page.tsx
'use client'

import { useEffect, useRef, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()
const BUCKET = 'resources'

type ResourceRow = {
  id: string
  title: string
  description: string | null
  file_path: string
  file_type: string | null
  file_size: number | null
  folder: string
  batch_id: string | null
  batch_name?: string | null
  uploaded_by: string | null
  created_at: string
}

type Batch = { id: string; name: string }

const FOLDERS = [
  'Class 11 - Physics',
  'Class 11 - Chemistry',
  'Class 11 - Maths',
  'Class 12 - Physics',
  'Class 12 - Chemistry',
  'Class 12 - Maths',
  'Class 9 - Science',
  'Class 10 - Science',
  'Dropper - Physics',
  'Dropper - Chemistry',
  'Dropper - Maths',
  'General',
]

function fileIcon(type: string | null) {
  if (!type) return '📄'
  if (type.includes('pdf')) return '📕'
  if (type.includes('image')) return '🖼️'
  if (type.includes('video')) return '🎬'
  if (type.includes('sheet') || type.includes('excel') || type.includes('csv')) return '📊'
  if (type.includes('word') || type.includes('doc')) return '📝'
  if (type.includes('zip') || type.includes('rar')) return '🗜️'
  return '📄'
}

function formatBytes(bytes: number | null) {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1048576).toFixed(1)} MB`
}

export default function AdminResourcesPage() {
  const [resources, setResources] = useState<ResourceRow[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [activeFolder, setActiveFolder] = useState<string>('All')
  const [search, setSearch] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  // Upload form
  const [uploadForm, setUploadForm] = useState({
    title: '',
    description: '',
    folder: FOLDERS[0],
    batch_id: '',
    file: null as File | null,
  })
  const [showUpload, setShowUpload] = useState(false)

  useEffect(() => { loadData() }, [])

  async function loadData() {
    setLoading(true)
    const [{ data: bData }, { data: rData }] = await Promise.all([
      supabase.from('batches').select('id, name').order('name'),
      supabase
        .from('resources')
        .select('id, title, description, file_path, file_type, file_size, folder, batch_id, uploaded_by, created_at, batches(name)')
        .order('created_at', { ascending: false }),
    ])
    setBatches(bData ?? [])
    setResources((rData ?? []).map((r: any) => ({ ...r, batch_name: r.batches?.name ?? null })))
    setLoading(false)
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault()
    if (!uploadForm.file) { setMessage({ type: 'error', text: 'Please select a file.' }); return }
    if (!uploadForm.title.trim()) { setMessage({ type: 'error', text: 'Title is required.' }); return }

    setUploading(true)
    setMessage(null)

    const file = uploadForm.file
    const ext = file.name.split('.').pop()
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
    const storagePath = `${uploadForm.folder}/${safeName}`

    // Upload to Supabase Storage
    const { error: storageErr } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, file, { contentType: file.type, upsert: false })

    if (storageErr) {
      setMessage({ type: 'error', text: `Upload failed: ${storageErr.message}` })
      setUploading(false)
      return
    }

    // Save metadata to DB
    const { error: dbErr } = await supabase.from('resources').insert({
      title: uploadForm.title.trim(),
      description: uploadForm.description.trim() || null,
      file_path: storagePath,
      file_type: file.type || null,
      file_size: file.size,
      folder: uploadForm.folder,
      batch_id: uploadForm.batch_id || null,
    })

    if (dbErr) {
      setMessage({ type: 'error', text: `File uploaded but DB record failed: ${dbErr.message}` })
    } else {
      setMessage({ type: 'success', text: `"${uploadForm.title}" uploaded successfully.` })
      setUploadForm({ title: '', description: '', folder: FOLDERS[0], batch_id: '', file: null })
      setShowUpload(false)
      if (fileRef.current) fileRef.current.value = ''
      loadData()
    }
    setUploading(false)
    setTimeout(() => setMessage(null), 5000)
  }

  async function handleDelete(r: ResourceRow) {
    if (!confirm(`Delete "${r.title}"? This will remove the file permanently.`)) return
    setDeleting(r.id)

    await supabase.storage.from(BUCKET).remove([r.file_path])
    const { error } = await supabase.from('resources').delete().eq('id', r.id)

    if (error) {
      setMessage({ type: 'error', text: `Delete failed: ${error.message}` })
    } else {
      setResources(prev => prev.filter(x => x.id !== r.id))
      setMessage({ type: 'success', text: `"${r.title}" deleted.` })
    }
    setDeleting(null)
    setTimeout(() => setMessage(null), 4000)
  }

  async function handleDownload(r: ResourceRow) {
    const { data } = await supabase.storage.from(BUCKET).createSignedUrl(r.file_path, 60)
    if (data?.signedUrl) window.open(data.signedUrl, '_blank')
  }

  // All unique folders from existing resources + predefined
  const allFolders = useMemo(() => {
    const existing = resources.map(r => r.folder).filter(Boolean)
    const combined = Array.from(new Set([...FOLDERS, ...existing])).sort()
    return ['All', ...combined]
  }, [resources])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return resources.filter(r => {
      const matchFolder = activeFolder === 'All' || r.folder === activeFolder
      const matchSearch = !q || r.title.toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q) ||
        r.folder.toLowerCase().includes(q)
      return matchFolder && matchSearch
    })
  }, [resources, activeFolder, search])

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Resources</h1>
          <p className="text-sm text-gray-500 mt-0.5">Upload and manage study material by folder</p>
        </div>
        <button
          onClick={() => setShowUpload(v => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white
                     text-sm font-semibold rounded-lg hover:bg-blue-800 transition"
        >
          {showUpload ? '✕ Cancel' : '+ Upload File'}
        </button>
      </div>

      {/* Message */}
      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm border ${
          message.type === 'success'
            ? 'bg-green-50 text-green-700 border-green-100'
            : 'bg-red-50 text-red-700 border-red-100'
        }`}>{message.text}</div>
      )}

      {/* ── Upload Form ── */}
      {showUpload && (
        <div className="bg-white border border-blue-200 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-gray-800 mb-4">Upload New File</h2>
          <form onSubmit={handleUpload} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                <input type="text" value={uploadForm.title}
                       onChange={e => setUploadForm(p => ({ ...p, title: e.target.value }))}
                       placeholder="e.g. Chapter 3 Notes" className={inputCls} required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Folder *</label>
                <select value={uploadForm.folder}
                        onChange={e => setUploadForm(p => ({ ...p, folder: e.target.value }))}
                        className={inputCls}>
                  {FOLDERS.map(f => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Batch (optional)</label>
                <select value={uploadForm.batch_id}
                        onChange={e => setUploadForm(p => ({ ...p, batch_id: e.target.value }))}
                        className={inputCls}>
                  <option value="">All batches</option>
                  {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">File *</label>
                <input type="file" ref={fileRef}
                       onChange={e => setUploadForm(p => ({ ...p, file: e.target.files?.[0] ?? null }))}
                       className="w-full text-sm text-gray-600 file:mr-3 file:py-1.5 file:px-3
                                  file:rounded-lg file:border-0 file:text-sm file:font-medium
                                  file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100
                                  cursor-pointer" required />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <input type="text" value={uploadForm.description}
                     onChange={e => setUploadForm(p => ({ ...p, description: e.target.value }))}
                     placeholder="Optional short description" className={inputCls} />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={uploading}
                      className="px-5 py-2 bg-blue-700 text-white text-sm font-semibold
                                 rounded-lg hover:bg-blue-800 transition disabled:opacity-60
                                 flex items-center gap-2">
                {uploading ? (
                  <>
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                    </svg>
                    Uploading…
                  </>
                ) : '↑ Upload'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="flex gap-5">

        {/* ── Sidebar: Folder list ── */}
        <div className="hidden sm:block w-56 flex-shrink-0">
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <p className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide
                          border-b border-gray-100">
              Folders
            </p>
            <nav className="py-2 max-h-[60vh] overflow-y-auto">
              {allFolders.map(f => {
                const count = f === 'All' ? resources.length : resources.filter(r => r.folder === f).length
                return (
                  <button
                    key={f}
                    onClick={() => setActiveFolder(f)}
                    className={`w-full text-left flex items-center justify-between
                                px-4 py-2.5 text-sm transition
                                ${activeFolder === f
                                  ? 'bg-blue-50 text-blue-700 font-medium'
                                  : 'text-gray-600 hover:bg-gray-50'
                                }`}
                  >
                    <span className="truncate">{f === 'All' ? '📂 All Files' : `📁 ${f}`}</span>
                    <span className="text-xs text-gray-400 ml-2 flex-shrink-0">{count}</span>
                  </button>
                )
              })}
            </nav>
          </div>
        </div>

        {/* ── Main: File list ── */}
        <div className="flex-1 min-w-0 space-y-3">

          {/* Search */}
          <input
            type="text"
            placeholder="Search files…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={inputCls}
          />

          {/* Mobile folder selector */}
          <select
            value={activeFolder}
            onChange={e => setActiveFolder(e.target.value)}
            className={`sm:hidden ${inputCls}`}
          >
            {allFolders.map(f => <option key={f} value={f}>{f}</option>)}
          </select>

          {loading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-16 bg-white border border-gray-100 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-xl py-16
                            flex flex-col items-center text-gray-400">
              <span className="text-4xl mb-3">📁</span>
              <p className="text-sm font-medium text-gray-500">No files in this folder</p>
              <p className="text-xs mt-1">Upload a file to get started</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map(r => (
                <div key={r.id}
                     className="bg-white border border-gray-200 rounded-xl px-4 py-3
                                flex items-center gap-3 hover:border-gray-300 transition">
                  <span className="text-2xl flex-shrink-0">{fileIcon(r.file_type)}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{r.title}</p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className="text-xs text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                        {r.folder}
                      </span>
                      {r.batch_name && (
                        <span className="text-xs text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded">
                          {r.batch_name}
                        </span>
                      )}
                      {r.file_size && (
                        <span className="text-xs text-gray-400">{formatBytes(r.file_size)}</span>
                      )}
                      <span className="text-xs text-gray-400">
                        {new Date(r.created_at).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                    {r.description && (
                      <p className="text-xs text-gray-500 mt-0.5 truncate">{r.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleDownload(r)}
                      className="text-xs text-blue-600 hover:underline font-medium px-2 py-1
                                 rounded hover:bg-blue-50 transition"
                    >
                      ↓ Download
                    </button>
                    <button
                      onClick={() => handleDelete(r)}
                      disabled={deleting === r.id}
                      className="text-xs text-red-500 hover:underline font-medium px-2 py-1
                                 rounded hover:bg-red-50 transition disabled:opacity-50"
                    >
                      {deleting === r.id ? '…' : 'Delete'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const inputCls = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                  transition bg-white`