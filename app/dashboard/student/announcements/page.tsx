'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Announcement = {
  id: string
  title: string
  body: string | null
  is_pinned: boolean
  is_marquee: boolean
  created_at: string
  target_role: string | null
}

export default function StudentAnnouncementsPage() {
  const { user } = useGlobalConfig()
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)

  const load = async () => {
    // Fetch announcements targeting 'student' or 'all' (null target_role)
    const { data } = await supabase
      .from('announcements')
      .select('id, title, body, is_pinned, is_marquee, created_at, target_role')
      .or('target_role.eq.student,target_role.is.null')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })

    setAnnouncements((data ?? []) as Announcement[])
    setLoading(false)
  }

  useEffect(() => {
    load()

    // Supabase Realtime — live updates when admin posts
    const channel = supabase
      .channel('announcements-student')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'announcements' },
        () => { load() }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [])

  const pinned = announcements.filter(a => a.is_pinned)
  const regular = announcements.filter(a => !a.is_pinned)

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Announcements</h1>

      {loading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : announcements.length === 0 ? (
        <p className="text-center text-gray-400 py-10">No announcements at this time.</p>
      ) : (
        <div className="space-y-6">
          {pinned.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold text-yellow-700 uppercase tracking-wider mb-3">
                📌 Pinned
              </h2>
              <div className="space-y-3">
                {pinned.map(a => (
                  <AnnouncementCard key={a.id} announcement={a} />
                ))}
              </div>
            </section>
          )}

          {regular.length > 0 && (
            <section>
              {pinned.length > 0 && (
                <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
                  Recent
                </h2>
              )}
              <div className="space-y-3">
                {regular.map(a => (
                  <AnnouncementCard key={a.id} announcement={a} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

function AnnouncementCard({ announcement: a }: { announcement: Announcement }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className={`bg-white border rounded-xl p-4 ${a.is_pinned ? 'border-yellow-200' : 'border-gray-200'}`}>
      <div className="flex justify-between items-start gap-3">
        <div className="flex-1">
          <div className="flex flex-wrap gap-2 items-center mb-1">
            <p className="font-semibold text-gray-800">{a.title}</p>
            {a.is_marquee && (
              <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">
                Marquee
              </span>
            )}
          </div>
          <p className="text-xs text-gray-400">
            {new Date(a.created_at).toLocaleDateString('en-IN', {
              day: '2-digit', month: 'short', year: 'numeric',
            })}
          </p>
        </div>
      </div>

      {a.body && (
        <div className="mt-2">
          {expanded ? (
            <p className="text-sm text-gray-600 leading-relaxed">{a.body}</p>
          ) : (
            <p className="text-sm text-gray-600 line-clamp-2">{a.body}</p>
          )}
          {a.body.length > 120 && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-xs text-teal-600 hover:text-teal-700 mt-1 font-medium"
            >
              {expanded ? 'Show less' : 'Read more'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}