'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Announcement = {
  id: string
  title: string
  body: string | null
  target_role: string | null
  is_pinned: boolean
  is_marquee: boolean
  created_at: string
}

export default function AnnouncementsPage() {
  const [list, setList] = useState<Announcement[]>([])
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [targetRole, setTargetRole] = useState('all')
  const [isPinned, setIsPinned] = useState(false)
  const [isMarquee, setIsMarquee] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('announcements')
      .select('id, title, body, target_role, is_pinned, is_marquee, created_at')
      .order('created_at', { ascending: false })
    setList((data as Announcement[]) ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) { setMessage('Title is required.'); return }
    setSaving(true)
    setMessage('')
    const { error } = await supabase.from('announcements').insert({
      title: title.trim(),
      body: body.trim() || null,
      target_role: targetRole === 'all' ? null : targetRole,
      is_pinned: isPinned,
      is_marquee: isMarquee,
    })
    if (error) { setMessage(error.message); setSaving(false); return }
    setTitle(''); setBody(''); setTargetRole('all'); setIsPinned(false); setIsMarquee(false)
    await load()
    setMessage('Announcement posted!')
    setSaving(false)
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this announcement?')) return
    await supabase.from('announcements').delete().eq('id', id)
    await load()
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Announcements</h1>

      <form onSubmit={handleAdd} className="bg-white rounded-xl border border-gray-200 p-5 mb-8 space-y-4">
        <h2 className="font-semibold text-gray-700">Post New Announcement</h2>

        {message && (
          <p className={`text-sm px-3 py-2 rounded-lg ${message.includes('posted') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
            {message}
          </p>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Announcement title"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Body</label>
          <textarea value={body} onChange={e => setBody(e.target.value)} rows={3} placeholder="Optional details..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none" />
        </div>
        <div className="flex flex-wrap gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Target Role</label>
            <select value={targetRole} onChange={e => setTargetRole(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="all">All</option>
              <option value="student">Students</option>
              <option value="faculty">Faculty</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700 mt-5 cursor-pointer">
            <input type="checkbox" checked={isPinned} onChange={e => setIsPinned(e.target.checked)} className="rounded" />
            Pin to top
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-700 mt-5 cursor-pointer">
            <input type="checkbox" checked={isMarquee} onChange={e => setIsMarquee(e.target.checked)} className="rounded" />
            Show as marquee
          </label>
        </div>
        <button type="submit" disabled={saving}
          className="bg-teal-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-teal-700 disabled:opacity-50 transition">
          {saving ? 'Posting...' : 'Post Announcement'}
        </button>
      </form>

      {loading ? (
        <div className="space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}</div>
      ) : list.length === 0 ? (
        <p className="text-center text-gray-400 py-10">No announcements yet.</p>
      ) : (
        <ul className="space-y-3">
          {list.map(a => (
            <li key={a.id} className="bg-white border border-gray-200 rounded-xl p-4 flex justify-between items-start gap-4">
              <div>
                <div className="flex gap-2 items-center flex-wrap mb-1">
                  <p className="font-medium text-gray-800">{a.title}</p>
                  {a.is_pinned && <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full">Pinned</span>}
                  {a.is_marquee && <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">Marquee</span>}
                  {a.target_role && <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full capitalize">{a.target_role}</span>}
                </div>
                {a.body && <p className="text-sm text-gray-500">{a.body}</p>}
                <p className="text-xs text-gray-400 mt-1">{new Date(a.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
              </div>
              <button onClick={() => handleDelete(a.id)} className="text-red-400 hover:text-red-600 text-sm shrink-0">Delete</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
