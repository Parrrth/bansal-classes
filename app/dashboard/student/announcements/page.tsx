'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useStudent } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()

type Announcement = {
  id: string; title: string; body: string | null
  is_pinned: boolean | null; target_batch_id: string | null
  publish_at: string | null; created_at: string
}

type Filter = 'all' | 'pinned' | 'batch' | 'general'

export default function AnnouncementsPage() {
  const student = useStudent()
  const { config } = useGlobalConfig()
  const secondaryColor = config?.secondary_color ?? '#059669'

  const [items,    setItems]    = useState<Announcement[]>([])
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [filter,   setFilter]   = useState<Filter>('all')
  const [page,     setPage]     = useState(0)
  const PAGE_SIZE = 20

  useEffect(() => {
    if (!student) return
    supabase
      .from('announcements')
      .select('id, title, body, is_pinned, target_batch_id, publish_at, created_at')
      .or(`target_role.eq.student,target_role.eq.all,target_role.is.null`)
      .or(`target_batch_id.eq.${
        student.batch_id ?? '00000000-0000-0000-0000-000000000000'
      },target_batch_id.is.null`)
      .lte('publish_at', new Date().toISOString())
      .order('is_pinned', { ascending: false })
      .order('publish_at', { ascending: false })
      .then(({ data, error: e }) => {
        if (e) { setError('Could not load announcements.'); setLoading(false); return }
        setItems((data ?? []) as Announcement[])
        setLoading(false)
      })
  }, [student])

  const filtered = useMemo(() => items.filter(a => {
    if (filter === 'pinned')  return a.is_pinned
    if (filter === 'batch')   return a.target_batch_id !== null
    if (filter === 'general') return a.target_batch_id === null
    return true
  }), [items, filter])

  const paginated = filtered.slice(0, (page + 1) * PAGE_SIZE)
  const hasMore   = filtered.length > paginated.length

  const FILTERS: { key: Filter; label: string }[] = [
    { key: 'all',     label: 'All' },
    { key: 'pinned',  label: '📌 Pinned' },
    { key: 'batch',   label: '📚 Batch' },
    { key: 'general', label: '🌍 General' },
  ]

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse max-w-3xl mx-auto">
        {[...Array(5)].map((_,i) => <div key={i} className="h-20 bg-gray-200 rounded-xl" />)}
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <h1 className="text-xl font-bold text-gray-900">📢 Announcements</h1>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700">⚠️ {error}</div>
      )}

      {/* Filter tabs */}
      <div className="flex gap-2 flex-wrap">
        {FILTERS.map(f => (
          <button key={f.key}
            onClick={() => { setFilter(f.key); setPage(0) }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
              filter === f.key ? 'text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
            style={filter === f.key ? { background: secondaryColor } : {}}>
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center">
          <span className="text-5xl mb-4">📢</span>
          <h3 className="text-base font-semibold text-gray-800">No announcements</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-xs">New notices will appear here</p>
        </div>
      ) : (
        <div className="space-y-3">
          {paginated.map(a => (
            <div key={a.id}
              className={`bg-white border rounded-xl overflow-hidden transition ${
                a.is_pinned ? 'border-amber-200' : 'border-gray-200'
              }`}
            >
              <button
                onClick={() => setExpanded(expanded === a.id ? null : a.id)}
                className="w-full flex items-start gap-3 px-5 py-4 text-left hover:bg-gray-50 transition"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {a.is_pinned && <span className="text-xs">📌</span>}
                    {a.target_batch_id && (
                      <span className="text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-100 px-1.5 py-0.5 rounded">Batch</span>
                    )}
                    <p className="text-sm font-semibold text-gray-900">{a.title}</p>
                  </div>
                  {a.body && expanded !== a.id && (
                    <p className="text-xs text-gray-500 mt-1 line-clamp-2">{a.body}</p>
                  )}
                  <p className="text-[10px] text-gray-400 mt-1">
                    {a.publish_at
                      ? new Date(a.publish_at).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })
                      : new Date(a.created_at).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })
                    }
                  </p>
                </div>
                <span className="text-gray-400 text-sm flex-shrink-0 mt-0.5">{expanded === a.id ? '▲' : '▼'}</span>
              </button>

              {expanded === a.id && a.body && (
                <div className="px-5 pb-5 border-t border-gray-50">
                  <p className="text-sm text-gray-700 whitespace-pre-line pt-3 leading-relaxed">{a.body}</p>
                </div>
              )}
            </div>
          ))}

          {hasMore && (
            <button
              onClick={() => setPage(p => p + 1)}
              className="w-full py-3 text-sm font-semibold text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition"
            >
              Load more
            </button>
          )}
        </div>
      )}
    </div>
  )
}
