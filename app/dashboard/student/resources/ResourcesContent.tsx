// app/dashboard/student/resources/ResourcesContent.tsx
// AUDIT FIX: switched from useStudent() → useStudentContext() to get `loaded` flag
// RULE: never fire API fetch until loaded===true; always render null-state when student===null
'use client'

import { useEffect, useState } from 'react'
import { useStudentContext } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type Resource = {
  id: string
  title: string
  description: string | null
  file_url: string
  file_type: string | null
  subject: string | null
  category: string | null
  created_at: string
  file_size_kb: number | null
}

const CATEGORY_COLORS: Record<string, string> = {
  notes:      'bg-blue-50 text-blue-700 border-blue-200',
  assignment: 'bg-purple-50 text-purple-700 border-purple-200',
  paper:      'bg-red-50 text-red-700 border-red-200',
  syllabus:   'bg-green-50 text-green-700 border-green-200',
  other:      'bg-gray-50 text-gray-600 border-gray-200',
}

const FILE_ICONS: Record<string, string> = {
  pdf: '📄', doc: '📝', docx: '📝', ppt: '📊', pptx: '📊',
  xls: '📈', xlsx: '📈', zip: '🗜️', mp4: '🎬', mp3: '🎵',
}

function getFileIcon(url: string, fileType?: string | null): string {
  const ext = (fileType ?? url.split('.').pop() ?? '').toLowerCase()
  return FILE_ICONS[ext] ?? '📎'
}

function formatSize(kb: number | null): string {
  if (!kb) return ''
  if (kb < 1024) return `${kb} KB`
  return `${(kb / 1024).toFixed(1)} MB`
}

export default function ResourcesContent() {
  const { student, loaded } = useStudentContext()
  const { config }          = useGlobalConfig()
  const accent              = config?.secondary_color ?? '#059669'

  const [items, setItems]                 = useState<Resource[]>([])
  const [loading, setLoading]             = useState(true)
  const [error, setError]                 = useState<string | null>(null)
  const [search, setSearch]               = useState('')
  const [filterSubject, setFilterSubject] = useState('all')
  const [filterCategory, setFilterCategory] = useState('all')

  useEffect(() => {
    // RULE: gate on loaded first, then student — prevents premature null return
    if (!loaded) return
    if (!student) { setLoading(false); return }
    fetch('/api/student/resources')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setItems(data)
        else setError('Could not load resources.')
      })
      .catch(() => setError('Network error — please refresh.'))
      .finally(() => setLoading(false))
  }, [loaded, student])

  const subjects   = ['all', ...Array.from(new Set(items.map(r => r.subject).filter(Boolean) as string[]))]
  const categories = ['all', ...Array.from(new Set(items.map(r => r.category).filter(Boolean) as string[]))]

  const filtered = items.filter(r => {
    const matchSearch   = !search || r.title.toLowerCase().includes(search.toLowerCase()) ||
      (r.description?.toLowerCase().includes(search.toLowerCase()) ?? false)
    const matchSubject  = filterSubject === 'all' || r.subject === filterSubject
    const matchCategory = filterCategory === 'all' || r.category === filterCategory
    return matchSearch && matchSubject && matchCategory
  })

  const grouped = filtered.reduce<Record<string, Resource[]>>((acc, r) => {
    const key = r.subject ?? 'General'
    acc[key] = acc[key] ? [...acc[key], r] : [r]
    return acc
  }, {})

  // RULE: skeleton while context OR API is loading
  if (!loaded || loading) return (
    <div className="space-y-3 max-w-3xl mx-auto">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="h-16 bg-gray-200 rounded-xl animate-pulse" />
      ))}
    </div>
  )

  // RULE: explicit null-state — never silently skip rendering
  if (!student) return (
    <div className="flex flex-col items-center justify-center h-48 gap-2 text-center">
      <p className="text-sm font-medium text-red-600">Student profile not found.</p>
      <p className="text-xs text-gray-500">Please contact your administrator.</p>
    </div>
  )

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Study Resources</h1>
        <p className="text-sm text-gray-500 mt-0.5">Notes, assignments, and past papers from your institute</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700">
          ⚠️ {error}
        </div>
      )}

      {items.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search resources…"
            className="flex-1 px-4 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
          />
          {subjects.length > 2 && (
            <select
              value={filterSubject}
              onChange={e => setFilterSubject(e.target.value)}
              className="px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none bg-white"
            >
              {subjects.map(s => (
                <option key={s} value={s}>{s === 'all' ? 'All Subjects' : s}</option>
              ))}
            </select>
          )}
          {categories.length > 2 && (
            <select
              value={filterCategory}
              onChange={e => setFilterCategory(e.target.value)}
              className="px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none bg-white"
            >
              {categories.map(c => (
                <option key={c} value={c}>{c === 'all' ? 'All Types' : c.charAt(0).toUpperCase() + c.slice(1)}</option>
              ))}
            </select>
          )}
        </div>
      )}

      {Object.keys(grouped).length > 0 ? (
        <div className="space-y-6">
          {Object.entries(grouped).map(([subject, resources]) => (
            <div key={subject}>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">{subject}</p>
              <div className="space-y-2">
                {resources.map(r => (
                  <ResourceRow key={r.id} resource={r} accent={accent} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center py-20 text-center">
          <span className="text-5xl mb-4">📚</span>
          <h3 className="text-base font-semibold text-gray-800">
            {search || filterSubject !== 'all' || filterCategory !== 'all'
              ? 'No resources match your filters'
              : 'No resources uploaded yet'}
          </h3>
          <p className="text-sm text-gray-500 mt-1 max-w-xs">
            {search || filterSubject !== 'all' || filterCategory !== 'all'
              ? 'Try adjusting your search or filters'
              : 'Your institute will upload study materials here'}
          </p>
        </div>
      )}
    </div>
  )
}

function ResourceRow({ resource: r, accent }: { resource: Resource; accent: string }) {
  const icon   = getFileIcon(r.file_url, r.file_type)
  const catCls = r.category ? (CATEGORY_COLORS[r.category] ?? CATEGORY_COLORS.other) : CATEGORY_COLORS.other
  const date   = new Date(r.created_at).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  })

  return (
    <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 flex items-center gap-4 hover:border-gray-300 transition-colors group">
      <span className="text-2xl flex-shrink-0">{icon}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-medium text-gray-900 truncate">{r.title}</p>
          {r.category && (
            <span className={`text-xs px-2 py-0.5 rounded-full border font-medium capitalize flex-shrink-0 ${catCls}`}>
              {r.category}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          {r.description && <p className="text-xs text-gray-500 truncate">{r.description}</p>}
          <span className="text-xs text-gray-300">·</span>
          <p className="text-xs text-gray-400 whitespace-nowrap">{date}</p>
          {r.file_size_kb && (
            <><span className="text-xs text-gray-300">·</span>
            <p className="text-xs text-gray-400 whitespace-nowrap">{formatSize(r.file_size_kb)}</p></>
          )}
        </div>
      </div>
      <a
        href={r.file_url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex-shrink-0 px-3 py-1.5 text-xs font-semibold text-white rounded-lg transition-opacity opacity-0 group-hover:opacity-100"
        style={{ backgroundColor: accent }}
      >
        Download
      </a>
    </div>
  )
}
