'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Batch = { id: string; name: string | null }
type Resource = {
  id: string
  title: string
  description: string | null
  url: string | null
  category: string | null
  batch_id: string | null
  is_active: boolean
  created_at: string
  batches: { name: string | null }[] | null
}

export default function AdminResourcesPage() {
  const [batches, setBatches] = useState<Batch[]>([])
  const [resources, setResources] = useState<Resource[]>([])
  const [form, setForm] = useState({ title: '', description: '', url: '', category: '', batch_id: '' })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    const [batchRes, resourceRes] = await Promise.all([
      supabase.from('batches').select('id, name').eq('is_active', true).order('name'),
      supabase.from('resources').select('id, title, description, url, category, batch_id, is_active, created_at, batches(name)').order('created_at', { ascending: false }),
    ])
    setBatches((batchRes.data ?? []) as Batch[])
    setResources((resourceRes.data ?? []) as Resource[])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const set = (key: string, val: string) => setForm(f => ({ ...f, [key]: val }))

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) { setMessage('Title is required.'); return }
    setSaving(true); setMessage('')

    const { error } = await supabase.from('resources').insert({
      title: form.title.trim(),
      description: form.description.trim() || null,
      url: form.url.trim() || null,
      category: form.category.trim() || null,
      batch_id: form.batch_id || null,
      is_active: true,
    })

    setSaving(false)
    if (error) { setMessage(error.message); return }
    setForm({ title: '', description: '', url: '', category: '', batch_id: '' })
    setMessage('Resource added!')
    await load()
  }

  const toggleActive = async (r: Resource) => {
    await supabase.from('resources').update({ is_active: !r.is_active }).eq('id', r.id)
    await load()
  }

  const deleteResource = async (id: string) => {
    if (!window.confirm('Delete this resource?')) return
    await supabase.from('resources').delete().eq('id', id)
    setResources(prev => prev.filter(r => r.id !== id))
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Resources</h1>

      <form onSubmit={handleAdd} className="bg-white rounded-xl border border-gray-200 p-5 mb-8 space-y-4">
        <h2 className="font-semibold text-gray-700">Add New Resource</h2>

        {message && (
          <p className={`text-sm px-3 py-2 rounded-lg ${message.includes('!') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
            {message}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
            <input value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Physics Chapter 3 Notes"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">URL / Link</label>
            <input value={form.url} onChange={e => set('url', e.target.value)} placeholder="https://drive.google.com/..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
            <input value={form.category} onChange={e => set('category', e.target.value)} placeholder="e.g. Notes, Assignment, Video"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Batch (optional)</label>
            <select value={form.batch_id} onChange={e => set('batch_id', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="">All batches</option>
              {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <input value={form.description} onChange={e => set('description', e.target.value)} placeholder="Optional short description"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
        </div>

        <button type="submit" disabled={saving}
          className="bg-teal-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-teal-700 disabled:opacity-50 transition">
          {saving ? 'Adding...' : 'Add Resource'}
        </button>
      </form>

      {loading ? (
        <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />)}</div>
      ) : resources.length === 0 ? (
        <p className="text-center text-gray-400 py-10">No resources added yet.</p>
      ) : (
        <div className="space-y-3">
          {resources.map(r => (
            <div key={r.id} className={`bg-white border rounded-xl p-4 flex justify-between items-start gap-4 ${r.is_active ? 'border-gray-200' : 'border-gray-100 opacity-60'}`}>
              <div className="min-w-0">
                <div className="flex flex-wrap gap-2 items-center mb-1">
                  <p className="font-medium text-gray-800 truncate">{r.title}</p>
                  {r.category && <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">{r.category}</span>}
                  {r.batches?.[0]?.name && <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{r.batches[0].name}</span>}
                </div>
                {r.description && <p className="text-sm text-gray-500">{r.description}</p>}
                {r.url && (
                  <a href={r.url} target="_blank" rel="noopener noreferrer"
                    className="text-xs text-teal-600 hover:underline mt-1 block truncate max-w-xs">
                    {r.url}
                  </a>
                )}
              </div>
              <div className="flex gap-3 text-sm shrink-0">
                <button onClick={() => toggleActive(r)} className="text-gray-500 hover:text-gray-700">
                  {r.is_active ? 'Hide' : 'Show'}
                </button>
                <button onClick={() => deleteResource(r.id)} className="text-red-400 hover:text-red-600">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}