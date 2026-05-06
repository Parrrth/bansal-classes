// app/dashboard/student/resources/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Resource = {
  id: string
  title: string
  description: string | null
  file_path: string
  file_type: string | null
  file_size: number | null
  folder: string
  created_at: string
}

const fileIcon: Record<string, string> = {
  pdf: '📄', doc: '📝', docx: '📝',
  ppt: '📊', pptx: '📊',
  xls: '📈', xlsx: '📈',
  jpg: '🖼', jpeg: '🖼', png: '🖼',
  mp4: '🎬', zip: '📦',
}

function getIcon(type: string | null) {
  if (!type) return '📎'
  const ext = type.toLowerCase().replace('.', '')
  return fileIcon[ext] ?? '📎'
}

function formatSize(bytes: number | null) {
  if (!bytes) return null
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function StudentResourcesPage() {
  const [resources, setResources] = useState<Resource[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedFolder, setSelectedFolder] = useState('All')
  const [downloading, setDownloading] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }

      // Get student's batch_id
      const { data: studentData } = await supabase
        .from('students')
        .select('id, batch_id')
        .eq('auth_user_id', user.id)
        .single()

      if (!studentData) { setLoading(false); return }

      // Get resources: either global (no batch) or matching student's batch
      let query = supabase
        .from('resources')
        .select('id, title, description, file_path, file_type, file_size, folder, created_at')
        .order('folder')
        .order('created_at', { ascending: false })

      if (studentData.batch_id) {
        query = query.or(`batch_id.is.null,batch_id.eq.${studentData.batch_id}`)
      } else {
        query = query.is('batch_id', null)
      }

      const { data } = await query
      setResources(data ?? [])
      setLoading(false)
    }
    load()
  }, [])

  async function handleDownload(resource: Resource) {
    setDownloading(resource.id)
    const { data, error } = await supabase.storage
      .from('resources')
      .createSignedUrl(resource.file_path, 60)

    if (error || !data?.signedUrl) {
      alert('Could not generate download link. Please try again.')
      setDownloading(null)
      return
    }

    const a = document.createElement('a')
    a.href = data.signedUrl
    a.download = resource.title
    a.target = '_blank'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setDownloading(null)
  }

  const folders = ['All', ...Array.from(new Set(resources.map(r => r.folder))).sort()]
  const displayed = selectedFolder === 'All'
    ? resources
    : resources.filter(r => r.folder === selectedFolder)

  // Group by folder for display
  const grouped: Record<string, Resource[]> = {}
  for (const r of displayed) {
    if (!grouped[r.folder]) grouped[r.folder] = []
    grouped[r.folder].push(r)
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Resources</h1>
        <p className="text-sm text-gray-500 mt-0.5">Study materials shared by your institute</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-16 bg-white border border-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : resources.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl py-16
                        flex flex-col items-center text-gray-400">
          <span className="text-4xl mb-3">📚</span>
          <p className="text-sm font-medium text-gray-500">No resources available yet</p>
          <p className="text-xs mt-1">Your admin will upload study materials here</p>
        </div>
      ) : (
        <>
          {/* Folder filter tabs */}
          <div className="flex gap-2 flex-wrap">
            {folders.map(f => (
              <button
                key={f}
                onClick={() => setSelectedFolder(f)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition
                            ${selectedFolder === f
                              ? 'bg-blue-700 text-white'
                              : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                            }`}
              >
                {f}
                {f !== 'All' && (
                  <span className="ml-1.5 text-xs opacity-70">
                    ({resources.filter(r => r.folder === f).length})
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Resources grouped by folder */}
          {Object.entries(grouped).map(([folder, items]) => (
            <div key={folder} className="space-y-2">
              {selectedFolder === 'All' && (
                <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide px-1">
                  {folder}
                </h2>
              )}
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="divide-y divide-gray-50">
                  {items.map(r => (
                    <div key={r.id}
                         className="flex items-center gap-4 px-5 py-3.5 hover:bg-gray-50 transition">
                      <span className="text-2xl flex-shrink-0">{getIcon(r.file_type)}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{r.title}</p>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          {r.description && (
                            <p className="text-xs text-gray-500 truncate max-w-xs">{r.description}</p>
                          )}
                          <span className="text-xs text-gray-400">
                            {new Date(r.created_at).toLocaleDateString('en-IN', {
                              day: 'numeric', month: 'short', year: 'numeric',
                            })}
                          </span>
                          {r.file_size && (
                            <span className="text-xs text-gray-400">{formatSize(r.file_size)}</span>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => handleDownload(r)}
                        disabled={downloading === r.id}
                        className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5
                                   text-xs font-medium text-blue-700 border border-blue-200
                                   rounded-lg hover:bg-blue-50 transition disabled:opacity-50"
                      >
                        {downloading === r.id ? (
                          <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24" fill="none">
                            <circle className="opacity-25" cx="12" cy="12" r="10"
                                    stroke="currentColor" strokeWidth="4"/>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                          </svg>
                        ) : (
                          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none"
                               stroke="currentColor" strokeWidth="2">
                            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
                            <polyline points="7 10 12 15 17 10"/>
                            <line x1="12" y1="15" x2="12" y2="3"/>
                          </svg>
                        )}
                        Download
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  )
}