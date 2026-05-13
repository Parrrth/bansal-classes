'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useStudent } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type Announcement = {
  id: string
  title: string
  body: string | null
  is_pinned: boolean
  priority: number
  target_role: string | null
  target_batch_id: string | null
  attachment_url: string | null
  attachment_label: string | null
  created_at: string
  expires_at: string | null
  is_marquee: boolean
}

export default function StudentAnnouncementsPage() {
  const student = useStudent()
  const config  = useGlobalConfig()
  const accent  = config?.secondary_color ?? '#059669'

  const [items, setItems]     = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [tab, setTab] = useState<'all' | 'pinned' | 'batch' | 'general'>('all')
  const [page, setPage] = useState(1)
  const PER_PAGE = 20

  useEffect(() => {
    if (!student) return
    const supabase = createClient()
    supabase
      .from('announcements')
      .select('id, title, body, is_pinned, priority, target_role, target_batch_id, attachment_url, attachment_label, created_at, expires_at, is_marquee')
      .or(`target_role.in.(student,all),target_role.is.null`)
      .or(`target_batch_id.eq.${student.batch_id ?? 'null'},target_batch_id.is.null`)
      .eq('is_draft', false)
      .or('publish_at.is.null,publish_at.lte.' + new Date().toISOString())
      .order('is_pinned', { ascending: false })
      .order('priority',  { ascending: false })
      .order('created_at', { ascending: false })
      .then(({ data, error: e }) => {
        if (e) { setError('Could not load announcements.'); setLoading(false); return }
        setItems((data as Announcement[]) ?? [])
        setLoading(false)
      })
  }, [student])

  const filtered = useMemo(() => {
    let list = items
    if (tab === 'pinned')  list = list.filter(a => a.is_pinned)
    if (tab === 'batch')   list = list.filter(a => a.target_batch_id !== null)
    if (tab === 'general') list = list.filter(a => a.target_batch_id === null)
    return list
  }, [items, tab])

  const paginated = filtered.slice(0, page * PER_PAGE)
  const hasMore   = filtered.length > page * PER_PAGE

  const tabs = [
    { key: 'all' as const,     label: 'All' },
    { key: 'pinned' as const,  label: '📌 Pinned' },
    { key: 'batch' as const,   label: '🎓 Batch' },
    { key: 'general' as const, label: '🌐 General' },
  ]

  if (loading) return (
    <div className="space-y-3 max-w-3xl mx-auto">
      {[...Array(5)].map((_, i) => <div key={i} className="h-20 bg-gray-200 rounded-xl animate-pulse" />)}
    </div>
  )

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Announcements</h1>
        <p className="text-sm text-gray-500 mt-0.5">Notices from your institute</p>
      </div>

      {error && <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700">⚠️ {error}</div>}

      {/* Tab bar */}
      <div className="flex gap-1.5 flex-wrap">
        {tabs.map(t => (
          <button key={t.key} onClick={() => { setTab(t.key); setPage(1) }}
            className={`text-xs px-3 py-1.5 rounded-full font-medium border transition ${
              tab === t.key ? 'text-white border-transparent' : 'bg-white text-gray-600 border-gray-200'
            }`}
            style={tab === t.key ? { backgroundColor: accent } : {}}>
            {t.label}
          </button>
        ))}
      </div>

      {paginated.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center">
          <span className="text-5xl mb-4">📢</span>
          <h3 className="text-base font-semibold text-gray-800">No announcements</h3>
          <p className="text-sm text-gray-500 mt-1">New notices will appear here</p>
        </div>
      ) : (
        <div className="space-y-3">
          {paginated.map(a => {
            const isOpen = expanded === a.id
            const borderCls = a.priority === 2 ? 'border-red-200' : a.is_pinned ? 'border-amber-200' : 'border-gray-200'
            return (
              <div key={a.id} className={`bg-white border rounded-2xl overflow-hidden ${borderCls}`}>
                <button
                  className="w-full px-5 py-4 text-left hover:bg-gray-50 transition"
                  onClick={() => setExpanded(isOpen ? null : a.id)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {a.is_pinned && <span className="text-sm">📌</span>}
                        <p className="text-sm font-semibold text-gray-900">{a.title}</p>
                        {a.priority === 2 && <span className="text-xs bg-red-50 text-red-600 border border-red-100 px-2 py-0.5 rounded-full">Urgent</span>}
                        {a.priority === 1 && <span className="text-xs bg-orange-50 text-orange-600 border border-orange-100 px-2 py-0.5 rounded-full">Important</span>}
                        {a.target_batch_id && <span className="text-xs bg-violet-50 text-violet-700 border border-violet-100 px-2 py-0.5 rounded-full">Batch</span>}
                      </div>
                      {!isOpen && a.body && (
                        <p className="text-xs text-gray-500 mt-1 line-clamp-2">{a.body}</p>
                      )}
                      <p className="text-xs text-gray-400 mt-1">
                        {new Date(a.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}
                      </p>
                    </div>
                    <span className="text-gray-400 text-xs mt-1 flex-shrink-0">{isOpen ? '▲' : '▼'}</span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-gray-100 px-5 py-4">
                    {a.body && (
                      <p className="text-sm text-gray-700 whitespace-pre-line leading-relaxed">{a.body}</p>
                    )}
                    {a.attachment_url && (
                      <a href={a.attachment_url} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 mt-3 text-sm font-medium text-blue-600 hover:underline">
                        📎 {a.attachment_label ?? 'View Attachment'}
                      </a>
                    )}
                    {a.expires_at && (
                      <p className="text-xs text-gray-400 mt-3">Expires: {new Date(a.expires_at).toLocaleDateString('en-IN',{day:'numeric',month:'long'})}</p>
                    )}
                  </div>
                )}
              </div>
            )
          })}

          {hasMore && (
            <button onClick={() => setPage(p => p + 1)}
              className="w-full py-3 text-sm font-medium text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition">
              Load more
            </button>
          )}
        </div>
      )}
    </div>
  )
}
