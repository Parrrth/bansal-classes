// app/dashboard/student/announcements/page.tsx
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Announcement = {
  id: string
  title: string
  body: string | null
  priority: number
  is_pinned: boolean
  target_batch_id: string | null
  attachment_url: string | null
  attachment_label: string | null
  created_at: string
  expires_at: string | null
  batch_name?: string | null
  isRead?: boolean
}

export default function StudentAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [studentId, setStudentId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [markingAll, setMarkingAll] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }

    const { data: student } = await supabase
      .from('students')
      .select('id, batch_id')
      .eq('auth_user_id', user.id)
      .single()

    const sid = student?.id ?? null
    setStudentId(sid)

    // fetch live announcements (not draft, not expired)
    const now = new Date().toISOString()
    const query = supabase
      .from('announcements')
      .select('id,title,body,priority,is_pinned,target_batch_id,attachment_url,attachment_label,created_at,expires_at,batches(name)')
      .eq('is_draft', false)
      .or(`expires_at.is.null,expires_at.gt.${now}`)
      .order('is_pinned', { ascending: false })
      .order('priority',  { ascending: false })
      .order('created_at', { ascending: false })

    const { data: ann } = student?.batch_id
      ? await query.or(`target_batch_id.is.null,target_batch_id.eq.${student.batch_id}`)
      : await query.is('target_batch_id', null)

    // fetch read ids
    let readSet = new Set<string>()
    if (sid) {
      const { data: reads } = await supabase
        .from('announcement_reads')
        .select('announcement_id')
        .eq('student_id', sid)
      ;(reads ?? []).forEach((r: any) => readSet.add(r.announcement_id))
    }

    setAnnouncements(
      (ann ?? []).map((a: any) => ({
        ...a,
        batch_name: a.batches?.name ?? null,
        isRead: readSet.has(a.id),
      }))
    )
    setLoading(false)
  }

  async function markRead(id: string) {
    if (!studentId) return
    setAnnouncements(prev => prev.map(a => a.id === id ? { ...a, isRead: true } : a))
    await supabase.from('announcement_reads')
      .upsert({ announcement_id: id, student_id: studentId }, { onConflict: 'announcement_id,student_id' })
  }

  async function markAllRead() {
    if (!studentId) return
    setMarkingAll(true)
    const unread = announcements.filter(a => !a.isRead)
    if (unread.length > 0) {
      await supabase.from('announcement_reads').upsert(
        unread.map(a => ({ announcement_id: a.id, student_id: studentId })),
        { onConflict: 'announcement_id,student_id' }
      )
      setAnnouncements(prev => prev.map(a => ({ ...a, isRead: true })))
    }
    setMarkingAll(false)
  }

  function toggle(id: string) {
    const isOpening = expanded !== id
    setExpanded(isOpening ? id : null)
    if (isOpening) markRead(id)
  }

  const unreadCount = announcements.filter(a => !a.isRead).length

  const priorityBorder = (a: Announcement) => {
    if (a.priority === 2) return 'border-l-4 border-l-red-400'
    if (a.priority === 1) return 'border-l-4 border-l-orange-400'
    if (a.is_pinned)      return 'border-l-4 border-l-amber-400'
    return ''
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Announcements</h1>
          <p className="text-sm text-gray-500 mt-0.5">Latest updates from the institute</p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} disabled={markingAll}
                  className="text-xs font-medium text-blue-600 hover:underline disabled:opacity-50">
            {markingAll ? 'Marking…' : `Mark all ${unreadCount} as read`}
          </button>
        )}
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
          {announcements.map(a => {
            const isOpen = expanded === a.id
            return (
              <div key={a.id}
                   className={`bg-white border border-gray-200 rounded-xl overflow-hidden
                               ${priorityBorder(a)} ${
                                 a.is_pinned ? 'bg-amber-50/20' : ''
                               }`}>
                <button
                  onClick={() => toggle(a.id)}
                  className="w-full flex items-start gap-3 px-5 py-4 hover:bg-gray-50/70 text-left"
                >
                  {/* Unread dot */}
                  <div className="mt-1.5 flex-shrink-0">
                    {!a.isRead
                      ? <span className="block w-2 h-2 rounded-full bg-blue-500" />
                      : <span className="block w-2 h-2 rounded-full bg-transparent" />
                    }
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {a.is_pinned && <span className="text-sm">📌</span>}
                      <p className={`text-sm font-semibold ${ !a.isRead ? 'text-gray-900' : 'text-gray-700' }`}>
                        {a.title}
                      </p>
                      {!a.isRead && (
                        <span className="text-xs bg-blue-50 text-blue-600 border border-blue-100
                                         px-2 py-0.5 rounded-full font-medium">New</span>
                      )}
                      {a.priority === 2 && (
                        <span className="text-xs bg-red-50 text-red-600 border border-red-100
                                         px-2 py-0.5 rounded-full font-medium">Urgent</span>
                      )}
                      {a.priority === 1 && (
                        <span className="text-xs bg-orange-50 text-orange-600 border border-orange-100
                                         px-2 py-0.5 rounded-full font-medium">Important</span>
                      )}
                      {a.batch_name && (
                        <span className="text-xs bg-purple-50 text-purple-700 border border-purple-100
                                         px-2 py-0.5 rounded-full">{a.batch_name}</span>
                      )}
                    </div>

                    {!isOpen && a.body && (
                      <p className="text-xs text-gray-500 mt-1 line-clamp-1">{a.body}</p>
                    )}

                    <p className="text-xs text-gray-400 mt-1">
                      {new Date(a.created_at).toLocaleDateString('en-IN', {
                        day: 'numeric', month: 'long', year: 'numeric',
                      })}
                    </p>
                  </div>

                  <svg className={`w-4 h-4 text-gray-400 mt-1 flex-shrink-0 transition-transform
                                   ${isOpen ? 'rotate-180' : ''}`}
                       viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M6 9l6 6 6-6"/>
                  </svg>
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-1 border-t border-gray-100 space-y-3">
                    {a.body && (
                      <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                        {a.body}
                      </p>
                    )}
                    {a.attachment_url && (
                      <a href={a.attachment_url} target="_blank" rel="noopener noreferrer"
                         className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50
                                    text-blue-700 text-sm font-medium rounded-lg
                                    hover:bg-blue-100 transition border border-blue-100">
                        📎 {a.attachment_label || 'View Attachment'}
                      </a>
                    )}
                    {a.expires_at && (
                      <p className="text-xs text-gray-400">
                        Valid until {new Date(a.expires_at).toLocaleDateString('en-IN', {
                          day: 'numeric', month: 'long', year: 'numeric'
                        })}
                      </p>
                    )}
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
