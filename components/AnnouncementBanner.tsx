'use client'

import { useEffect, useState } from 'react'

type Announcement = {
  id: string
  title: string
  body: string
  severity: 'info' | 'warning' | 'critical'
  target: 'public' | 'students' | 'all'
  is_dismissible: boolean
  expires_at: string | null
}

const SEVERITY_STYLES = {
  info: {
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    text: 'text-blue-900',
    muted: 'text-blue-700',
    icon: '📢',
    badge: 'bg-blue-100 text-blue-700',
  },
  warning: {
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-900',
    muted: 'text-amber-700',
    icon: '⚠️',
    badge: 'bg-amber-100 text-amber-700',
  },
  critical: {
    bg: 'bg-red-50',
    border: 'border-red-200',
    text: 'text-red-900',
    muted: 'text-red-700',
    icon: '🚨',
    badge: 'bg-red-100 text-red-700',
  },
}

interface Props {
  /** 'public' = show on public pages only (non-students)
   *  'students' = show in student dashboard only
   *  pass nothing to show all */
  context?: 'public' | 'students'
  className?: string
}

export default function AnnouncementBanner({ context, className = '' }: Props) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())

  useEffect(() => {
    fetch('/api/announcements')
      .then(r => r.json())
      .then(({ data }) => {
        if (!data) return
        const filtered = (data as Announcement[]).filter(a => {
          if (!context) return true
          if (a.target === 'all') return true
          return a.target === context
        })
        setAnnouncements(filtered)
      })
      .catch(() => {})
  }, [context])

  const visible = announcements.filter(a => !dismissed.has(a.id))
  if (visible.length === 0) return null

  return (
    <div className={`space-y-2 ${className}`}>
      {visible.map(a => {
        const s = SEVERITY_STYLES[a.severity]
        return (
          <div key={a.id}
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${s.bg} ${s.border}`}
            role="alert"
            aria-live={a.severity === 'critical' ? 'assertive' : 'polite'}>
            <span className="text-lg flex-shrink-0 mt-0.5">{s.icon}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className={`text-sm font-semibold ${s.text}`}>{a.title}</p>
                <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium capitalize ${s.badge}`}>
                  {a.severity}
                </span>
              </div>
              {a.body && (
                <p className={`text-sm mt-0.5 ${s.muted}`}>{a.body}</p>
              )}
            </div>
            {a.is_dismissible && (
              <button
                onClick={() => setDismissed(prev => new Set([...prev, a.id]))}
                className={`flex-shrink-0 text-xl leading-none hover:opacity-70 transition ${s.muted}`}
                aria-label="Dismiss announcement">
                ×
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
