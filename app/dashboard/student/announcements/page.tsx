// app/dashboard/student/announcements/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Announcement = {
  id: string
  title: string
  body: string | null
  is_pinned: boolean
  is_marquee: boolean
  priority: number
  target_role: string | null
  publish_at: string | null
  expires_at: string | null
  created_at: string
}

export default function StudentAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const now = new Date().toISOString()
      const { data } = await supabase
        .from('announcements')
        .select('id, title, body, is_pinned, is_marquee, priority, target_role, publish_at, expires_at, created_at')
        .or('target_role.eq.student,target_role.eq.all,target_role.is.null')
        .or(`publish_at.is.null,publish_at.lte.${now}`)
        .order('is_pinned', { ascending: false })
        .order('priority', { ascending: false })
        .order('created_at', { ascending: false })

      // Filter out expired on client (belt-and-suspenders)
      const live = (data ?? []).filter(a =>
        !a.expires_at || new Date(a.expires_at) > new Date()
      )
      setAnnouncements(live)
      setLoading(false)
    }
    load()
  }, [])

  return (
    <div className="max-w-3xl mx-auto space-y-5">

      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">Announcements</h1>
        <p className="text-sm text-gray-500 mt-0.5">Notices from your institute</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-white border border-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : announcements.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl py-16
                        flex flex-col items-center text-gray-400">
          <span className="text-4xl mb-3">📢</span>
          <p className="text-sm font-medium text-gray-500">No announcements right now</p>
          <p className="text-xs mt-1">Check back later</p>
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map(a => (
            <div key={a.id}
                 className={`bg-white border rounded-xl px-5 py-4
                             ${a.is_pinned ? 'border-amber-200 bg-amber-50/30' : 'border-gray-200'}`}>
              <div className="flex items-start gap-3">
                {a.is_pinned && (
                  <span className="text-base mt-0.5 flex-shrink-0">📌</span>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-gray-900">{a.title}</h3>
                    {a.priority > 0 && (
                      <span className="text-xs bg-red-50 text-red-600 border border-red-100
                                       px-2 py-0.5 rounded-full font-medium">
                        Important
                      </span>
                    )}
                  </div>
                  {a.body && (
                    <p className="text-sm text-gray-600 mt-1.5 whitespace-pre-line leading-relaxed">
                      {a.body}
                    </p>
                  )}
                  <p className="text-xs text-gray-400 mt-2">
                    {new Date(a.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric', month: 'short', year: 'numeric',
                    })}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}