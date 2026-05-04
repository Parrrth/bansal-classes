'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Batch = {
  id: string
  name: string | null
  description: string | null
  capacity: number | null
  is_active: boolean
  created_at: string
}

export default function AdminBatchesPage() {
  const [batches, setBatches] = useState<Batch[]>([])
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [capacity, setCapacity] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('batches')
      .select('id, name, description, capacity, is_active, created_at')
      .order('name')
    if (error) setMessage(error.message)
    else setBatches((data ?? []) as Batch[])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const resetForm = () => {
    setName(''); setDescription(''); setCapacity(''); setEditId(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { setMessage('Batch name is required.'); return }
    setSaving(true); setMessage('')

    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      capacity: capacity ? Number(capacity) : null,
    }

    const { error } = editId
      ? await supabase.from('batches').update(payload).eq('id', editId)
      : await supabase.from('batches').insert(payload)

    setSaving(false)
    if (error) { setMessage(error.message); return }

    resetForm()
    await load()
    setMessage(editId ? 'Batch updated!' : 'Batch created!')
  }

  const startEdit = (b: Batch) => {
    setEditId(b.id)
    setName(b.name ?? '')
    setDescription(b.description ?? '')
    setCapacity(b.capacity?.toString() ?? '')
    setMessage('')
  }

  const toggleActive = async (b: Batch) => {
    await supabase.from('batches').update({ is_active: !b.is_active }).eq('id', b.id)
    await load()
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Batches</h1>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-5 mb-8 space-y-4">
        <h2 className="font-semibold text-gray-700">{editId ? 'Edit Batch' : 'Create New Batch'}</h2>

        {message && (
          <p className={`text-sm px-3 py-2 rounded-lg ${message.includes('!') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
            {message}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">Batch Name *</label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. JEE 2026 Batch A"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div className="md:col-span-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">Capacity</label>
            <input type="number" value={capacity} onChange={e => setCapacity(e.target.value)} placeholder="e.g. 40"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div className="md:col-span-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <input value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
        </div>

        <div className="flex gap-3">
          <button type="submit" disabled={saving}
            className="bg-teal-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-teal-700 disabled:opacity-50 transition">
            {saving ? 'Saving...' : editId ? 'Update Batch' : 'Create Batch'}
          </button>
          {editId && (
            <button type="button" onClick={resetForm}
              className="px-5 py-2 rounded-lg border border-gray-300 text-sm text-gray-600 hover:bg-gray-50 transition">
              Cancel
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />)}</div>
      ) : batches.length === 0 ? (
        <p className="text-center text-gray-400 py-10">No batches yet. Create one above.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 uppercase text-xs tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Capacity</th>
                <th className="px-4 py-3 text-left">Description</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {batches.map(b => (
                <tr key={b.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800">{b.name ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{b.capacity ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{b.description ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${b.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {b.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-3">
                      <button onClick={() => startEdit(b)} className="text-teal-600 hover:underline">Edit</button>
                      <button onClick={() => toggleActive(b)} className="text-gray-500 hover:text-gray-700">
                        {b.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}