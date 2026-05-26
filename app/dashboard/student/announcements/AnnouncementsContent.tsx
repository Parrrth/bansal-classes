// app/dashboard/student/announcements/AnnouncementsContent.tsx
'use client'

import { useEffect, useState } from 'react'
import { useStudentContext } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type Announcement = {
  id: string
  title: string
  body: string
  is_pinned: boolean
  created_at: string
  target_audience: string | null
  admin?: { name: string } | null
}

const AUDIENCE_LABELS: Record<string, { label: string; cls: string }> = {
  all:     { label: 'All Students', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  batch:   { label: 'Your Batch',   cls: 'bg-purple-50 text-purple-700 border-purple-200' },
  general: { label: 'General',      cls: 'bg-gray-50 text-gray-600 border-gray-200' },
}

export default function AnnouncementsContent() {
  const { student, loaded } = useStudentContext()
  const { config }          = useGlobalConfig()
  const accent              = config?.secondary_color ?? '#059669'

  const [items, setItems]     = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)

  useEffect(() => {
    if (!loaded) return
    if (!student) { setLoading(false); return }
    fetch('/api/student/announcements')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setItems(data)
        else setError('Could not load announcements.')
      })
      .catch(() => setError('Network error — please refresh.'))
      .finally(() => setLoading(false))
  }, [loaded, student?.id])

  const pinned  = items.filter(a => a.is_pinned)
  const regular = items.filter(a => !a.is_pinned)

  if (!loaded || loading) return (
    <div className="space-y-3 max-w-3xl mx-auto">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="h-20 bg-gray-200 rounded-xl animate-pulse" />
      ))}
    </div>
  )

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center h-48 gap-2 text-center">
        <p className="text-sm font-medium text-red-600">Student profile not found.</p>
        <p className="text-xs text-gray-500">Please contact your administrator.</p>
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Announcements</h1>
        <p className="text-sm text-gray-500 mt-0.5">Important notices from your institute</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700">
          ⚠️ {error}
        </div>
      )}

      {pinned.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">📌 Pinned</p>
          {pinned.map(a => <AnnouncementCard key={a.id} announcement={a} pinned />)}
        </div>
      )}

      {regular.length > 0 && (
        <div className="space-y-3">
          {pinned.length > 0 && (
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Recent</p>
          )}
          {regular.map(a => <AnnouncementCard key={a.id} announcement={a} />)}
        </div>
      )}

      {items.length === 0 && !error && (
        <div className="flex flex-col items-center py-20 text-center">
          <span className="text-5xl mb-4">📢</span>
          <h3 className="text-base font-semibold text-gray-800">No announcements yet</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-xs">
            Your institute will post important updates here. Check back soon!
          </p>
        </div>
      )}
    </div>
  )
}

function AnnouncementCard({
  announcement: a,
  pinned = false,
}: {
  announcement: Announcement
  pinned?: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const audience = a.target_audience ? AUDIENCE_LABELS[a.target_audience] : null
  const date = new Date(a.created_at).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
  const bodyPreview = a.body.length > 160 && !expanded
    ? a.body.slice(0, 160) + '…'
    : a.body

  return (
    <div className={`bg-white rounded-2xl border ${
      pinned ? 'border-amber-300 ring-1 ring-amber-200' : 'border-gray-200'
    } overflow-hidden`}>
      <div className="px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {pinned && (
                <span className="text-xs font-semibold text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                  📌 Pinned
                </span>
              )}
              {audience && (
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${audience.cls}`}>
                  {audience.label}
                </span>
              )}
            </div>
            <h3 className="text-sm font-semibold text-gray-900 mt-1.5">{a.title}</h3>
          </div>
          <p className="text-xs text-gray-400 whitespace-nowrap flex-shrink-0">{date}</p>
        </div>
        <p className="text-sm text-gray-600 mt-2 leading-relaxed whitespace-pre-line">{bodyPreview}</p>
        {a.body.length > 160 && (
          <button
            onClick={() => setExpanded(v => !v)}
            className="text-xs font-medium mt-2 hover:underline"
            style={{ color: '#059669' }}
          >
            {expanded ? 'Show less' : 'Read more'}
          </button>
        )}
        {a.admin?.name && (
          <p className="text-xs text-gray-400 mt-3 border-t border-gray-50 pt-2">
            Posted by {a.admin.name}
          </p>
        )}
      </div>
    </div>
  )
}
