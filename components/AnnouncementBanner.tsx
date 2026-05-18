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
    wrapper:  'bg-blue-50 border-blue-200',
    stripe:   '',
    icon:     '📢',
    title:    'text-blue-900 font-semibold',
    body:     'text-blue-700',
    badge:    'bg-blue-100 text-blue-700',
    dismiss:  'text-blue-400 hover:text-blue-700',
  },
  warning: {
    wrapper:  'bg-amber-50 border-amber-300',
    stripe:   'border-l-4 border-l-amber-400',
    icon:     '⚠️',
    title:    'text-amber-900 font-semibold',
    body:     'text-amber-700',
    badge:    'bg-amber-100 text-amber-700',
    dismiss:  'text-amber-400 hover:text-amber-700',
  },
  critical: {
    wrapper:  'bg-red-50 border-red-300',
    stripe:   'border-l-4 border-l-red-500',
    icon:     '🚨',
    title:    'text-red-900 font-bold',
    body:     'text-red-700',
    badge:    'bg-red-100 text-red-700',
    dismiss:  'text-red-400 hover:text-red-700',
  },
}

interface Props {
  /** 'public'   = show only announcements targeted at public/all
   *  'students' = show only announcements targeted at students/all
   *  undefined  = show everything */
  context?: 'public' | 'students'
  className?: string
}

export default function AnnouncementBanner({ context, className = '' }: Props) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [dismissed, setDismissed]         = useState<Set<string>>(new Set())
  const [entered, setEntered]             = useState(false)

  useEffect(() => {
    fetch('/api/announcements')
      .then(r => r.json())
      .then(({ data }) => {
        if (!data) return
        const now = new Date()
        const filtered = (data as Announcement[]).filter(a => {
          // Client-side expiry filter
          if (a.expires_at && new Date(a.expires_at) < now) return false
          if (!context) return true
          return a.target === 'all' || a.target === context
        })
        setAnnouncements(filtered)
        if (filtered.length > 0) {
          // Slight delay so the slide-in is visible
          requestAnimationFrame(() => setTimeout(() => setEntered(true), 60))
        }
      })
      .catch(() => {})
  }, [context])

  const visible = announcements.filter(a => !dismissed.has(a.id))
  if (visible.length === 0) return null

  return (
    <div
      className={`space-y-2 transition-all duration-500 ease-out ${
        entered ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3'
      } ${className}`}>
      {visible.map(a => {
        const s = SEVERITY_STYLES[a.severity]
        return (
          <div
            key={a.id}
            role="alert"
            aria-live={a.severity === 'critical' ? 'assertive' : 'polite'}
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${
              a.severity === 'critical' ? 'shadow-md' : ''
            } ${s.wrapper} ${s.stripe}`}>

            <span
              className={`text-lg flex-shrink-0 mt-0.5 ${
                a.severity === 'critical' ? 'animate-bounce' : ''
              }`}>
              {s.icon}
            </span>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className={`text-sm ${s.title}`}>{a.title}</p>
                <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium capitalize ${s.badge}`}>
                  {a.severity}
                </span>
                {a.severity === 'critical' && (
                  <span className="flex items-center gap-1 text-xs text-red-600 font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse inline-block" />
                    URGENT
                  </span>
                )}
              </div>
              {a.body && (
                <p className={`text-sm mt-0.5 ${s.body}`}>{a.body}</p>
              )}
            </div>

            {a.is_dismissible && (
              <button
                onClick={() => setDismissed(prev => new Set([...prev, a.id]))}
                className={`flex-shrink-0 text-xl leading-none transition ${s.dismiss}`}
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
