// app/dashboard/student/announcements/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Announcement = {
  id: string
  title: string
  body: string
  created_at: string
  target_batch_id: string | null
  batch_name?: string
}

export default function StudentAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }

      // Get student batch
      const { data: student } = await supabase
        .from('students')
        .select('id, batch_id')
        .eq('auth_user_id', user.id)
        .single()

      // Fetch announcements for: all students OR this student's batch
      const query = supabase
        .from('announcements')
        .select('id, title, body, created_at, target_batch_id, batches(name)')
        .order('created_at', { ascending: false })

      const { data } = student?.batch_id
        ? await query.or(`target_batch_id.is.null,target_batch_id.eq.${student.batch_id}`)
        : await query.is('target_batch_id', null)

      setAnnouncements((data ?? []).map((a: any) => ({
        ...a,
        batch_name: a.batches?.name ?? null,
      })))
      setLoading(false)
    }
    load()
  }, [])

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Announcements</h1>
        <p className="text-sm text-gray-500 mt-0.5">Latest updates from the institute</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-24 bg-white border border-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : announcements.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl py-14 text-center text-gray-400">
          <span className="text-4xl block mb-3">📢</span>
          <p className="text-sm font-medium text-gray-500">No announcements yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((a, i) => {
            const isNew  = i < 2
            const isOpen = expanded === a.id
            return (
              <div key={a.id}
                   className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <button
                  onClick={() => setExpanded(isOpen ? null : a.id)}
                  className="w-full flex items-start gap-3 px-5 py-4 hover:bg-gray-50 text-left"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-gray-900">{a.title}</p>
                      {isNew && (
                        <span className="text-xs bg-teal-50 text-teal-700 border border-teal-100
                                         px-2 py-0.5 rounded-full font-medium">New</span>
                      )}
                      {a.batch_name && (
                        <span className="text-xs bg-purple-50 text-purple-700 border border-purple-100
                                         px-2 py-0.5 rounded-full">{a.batch_name}</span>
                      )}
                    </div>
                    {!isOpen && (
                      <p className="text-xs text-gray-500 mt-1 line-clamp-1">{a.body}</p>
                    )}
                    <p className="text-xs text-gray-400 mt-1">
                      {new Date(a.created_at).toLocaleDateString('en-IN', {
                        day: 'numeric', month: 'long', year: 'numeric',
                      })}
                    </p>
                  </div>
                  <svg className={`w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0 transition-transform
                                   ${isOpen ? 'rotate-180' : ''}`}
                       viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M6 9l6 6 6-6"/>
                  </svg>
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-1 border-t border-gray-100">
                    <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                      {a.body}
                    </p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}