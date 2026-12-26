// app/dashboard/admin/fees/concessions/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import CloseOnEscape from '@/components/ui/CloseOnEscape'

type Student = { id: string; name: string; student_code: string | null; batch_name: string | null }
type Concession = {
  id: string
  student_id: string
  student_name: string
  student_code: string | null
  batch_name: string | null
  label: string
  concession_type: 'fixed' | 'percentage'
  amount: number | null
  percentage: number | null
  applies_to: string
  is_active: boolean
  notes: string | null
  created_at: string
}

const EMPTY_FORM = {
  student_id: '',
  label: '',
  concession_type: 'fixed' as 'fixed' | 'percentage',
  amount: '',
  percentage: '',
  applies_to: 'all',
  notes: '',
  is_active: true,
}

export default function ConcessionsPage() {
  const [concessions, setConcessions] = useState<Concession[]>([])
  const [students,    setStudents]    = useState<Student[]>([])
  const [loading,     setLoading]     = useState(true)
  const [showForm,    setShowForm]    = useState(false)
  const [editing,     setEditing]     = useState<Concession | null>(null)
  const [form,        setForm]        = useState(EMPTY_FORM)
  const [saving,      setSaving]      = useState(false)
  const [deleting,    setDeleting]    = useState<string | null>(null)
  const [msg,         setMsg]         = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [filterActive, setFilterActive] = useState<'all' | 'active' | 'inactive'>('all')

  const load = useCallback(async () => {
    setLoading(true)
    const [conRes, stRes] = await Promise.all([
      fetch('/api/admin/fees/concessions'),
      fetch('/api/admin/fees/concessions?resource=students'),
    ])
    const conJson = await conRes.json()
    const stJson  = await stRes.json()
    if (conJson.data)     setConcessions(conJson.data)
    if (stJson.students)  setStudents(stJson.students)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setMsg(null)
    setShowForm(true)
  }

  function openEdit(c: Concession) {
    setEditing(c)
    setForm({
      student_id:       c.student_id,
      label:            c.label,
      concession_type:  c.concession_type,
      amount:           c.amount != null ? String(c.amount) : '',
      percentage:       c.percentage != null ? String(c.percentage) : '',
      applies_to:       c.applies_to,
      notes:            c.notes ?? '',
      is_active:        c.is_active,
    })
    setMsg(null)
    setShowForm(true)
  }

  async function handleSave() {
    if (!form.student_id || !form.label.trim()) {
      setMsg({ type: 'error', text: 'Student and label are required.' }); return
    }
    if (form.concession_type === 'fixed' && (!form.amount || isNaN(Number(form.amount)))) {
      setMsg({ type: 'error', text: 'Enter a valid fixed amount.' }); return
    }
    if (form.concession_type === 'percentage' && (!form.percentage || isNaN(Number(form.percentage)) || Number(form.percentage) > 100)) {
      setMsg({ type: 'error', text: 'Enter a valid percentage (0–100).' }); return
    }
    setSaving(true); setMsg(null)
    const body = {
      student_id:      form.student_id,
      label:           form.label.trim(),
      concession_type: form.concession_type,
      amount:          form.concession_type === 'fixed'      ? Number(form.amount)     : null,
      percentage:      form.concession_type === 'percentage' ? Number(form.percentage) : null,
      applies_to:      form.applies_to.trim() || 'all',
      notes:           form.notes.trim() || null,
      is_active:       form.is_active,
    }
    const url    = editing ? `/api/admin/fees/concessions/${editing.id}` : '/api/admin/fees/concessions'
    const method = editing ? 'PATCH' : 'POST'
    const res    = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const json   = await res.json()
    if (!res.ok) {
      setMsg({ type: 'error', text: json.error ?? 'Save failed.' })
      setSaving(false); return
    }
    setMsg({ type: 'success', text: editing ? 'Concession updated.' : 'Concession created.' })
    setSaving(false)
    setShowForm(false)
    load()
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this concession? This cannot be undone.')) return
    setDeleting(id)
    const res = await fetch(`/api/admin/fees/concessions/${id}`, { method: 'DELETE' })
    if (!res.ok) { alert('Delete failed.') }
    setDeleting(null)
    load()
  }

  const filtered = concessions.filter(c => {
    if (filterActive === 'active')   return c.is_active
    if (filterActive === 'inactive') return !c.is_active
    return true
  })

  const totalValue = filtered.reduce((s, c) => {
    if (c.concession_type === 'fixed' && c.amount) return s + c.amount
    return s
  }, 0)

  return (
    <div className="space-y-5 max-w-full">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/admin/fees" className="text-sm text-gray-400 hover:text-gray-600">← Fees</Link>
            <span className="text-gray-300">/</span>
            <h1 className="text-xl font-bold text-gray-900">Fee Concessions</h1>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">Manage discounts and exemptions granted to students</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-teal-700 text-white text-sm font-semibold rounded-xl hover:bg-teal-800 transition"
        >
          + Add Concession
        </button>
      </div>

      {/* Toast */}
      {msg && !showForm && (
        <div className={`px-4 py-2.5 rounded-xl text-sm border ${
          msg.type === 'success' ? 'bg-green-50 text-green-700 border-green-100' : 'bg-red-50 text-red-700 border-red-100'
        }`}>{msg.text}</div>
      )}

      {/* Summary + filter */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
          {(['all', 'active', 'inactive'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilterActive(f)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition ${
                filterActive === f ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >{f}</button>
          ))}
        </div>
        <span className="text-xs text-gray-400">{filtered.length} concession{filtered.length !== 1 ? 's' : ''}</span>
        {totalValue > 0 && (
          <span className="text-xs text-gray-400">· ₹{totalValue.toLocaleString('en-IN')} fixed value</span>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-gray-100 rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl px-6 py-16 text-center">
          <p className="text-3xl mb-2">🎗️</p>
          <p className="text-sm font-medium text-gray-600">No concessions found.</p>
          <p className="text-xs text-gray-400 mt-1">Click "+ Add Concession" to grant a discount to a student.</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-left">
                <th className="px-4 py-3 font-semibold text-gray-700">Student</th>
                <th className="px-4 py-3 font-semibold text-gray-700">Label</th>
                <th className="px-4 py-3 font-semibold text-gray-700">Value</th>
                <th className="px-4 py-3 font-semibold text-gray-700">Applies To</th>
                <th className="px-4 py-3 font-semibold text-gray-700">Status</th>
                <th className="px-4 py-3 font-semibold text-gray-700">Notes</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(c => (
                <tr key={c.id} className="hover:bg-gray-50 transition">
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-900">{c.student_name}</div>
                    <div className="text-xs text-gray-400">
                      {c.batch_name ?? 'No batch'}{c.student_code ? ` · ${c.student_code}` : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-700 font-medium">{c.label}</td>
                  <td className="px-4 py-3">
                    {c.concession_type === 'fixed'
                      ? <span className="font-semibold text-gray-800">₹{Number(c.amount).toLocaleString('en-IN')}</span>
                      : <span className="font-semibold text-blue-700">{c.percentage}%</span>
                    }
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    {c.applies_to === 'all' ? 'All installments' : c.applies_to}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${
                      c.is_active
                        ? 'bg-green-50 text-green-700 border-green-100'
                        : 'bg-gray-100 text-gray-400 border-gray-200'
                    }`}>
                      {c.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs max-w-[160px] truncate">
                    {c.notes ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2 justify-end">
                      <button
                        onClick={() => openEdit(c)}
                        className="px-2.5 py-1 text-xs font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
                      >Edit</button>
                      <button
                        onClick={() => handleDelete(c.id)}
                        disabled={deleting === c.id}
                        className="px-2.5 py-1 text-xs font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition disabled:opacity-50"
                      >{deleting === c.id ? '…' : 'Delete'}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <CloseOnEscape onClose={() => setShowForm(false)} />
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">{editing ? 'Edit Concession' : 'Add Concession'}</h2>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
            </div>

            <div className="px-6 py-4 space-y-4">
              {/* Student */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Student *</label>
                <select
                  value={form.student_id}
                  onChange={e => setForm(p => ({ ...p, student_id: e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value="">Select a student…</option>
                  {students.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name}{s.student_code ? ` (${s.student_code})` : ''}{s.batch_name ? ` — ${s.batch_name}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Label */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Concession Label *</label>
                <input
                  type="text"
                  placeholder="e.g. Sibling Discount, Merit Scholarship"
                  value={form.label}
                  onChange={e => setForm(p => ({ ...p, label: e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              {/* Type + Value */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Type</label>
                <div className="flex gap-2 mb-2">
                  {(['fixed', 'percentage'] as const).map(t => (
                    <button
                      key={t}
                      onClick={() => setForm(p => ({ ...p, concession_type: t }))}
                      className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition capitalize ${
                        form.concession_type === t
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                      }`}
                    >{t === 'fixed' ? '₹ Fixed Amount' : '% Percentage'}</button>
                  ))}
                </div>
                {form.concession_type === 'fixed' ? (
                  <input
                    type="number"
                    min="0"
                    placeholder="Amount in ₹"
                    value={form.amount}
                    onChange={e => setForm(p => ({ ...p, amount: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                ) : (
                  <input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="Percentage (0–100)"
                    value={form.percentage}
                    onChange={e => setForm(p => ({ ...p, percentage: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                )}
              </div>

              {/* Applies To */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Applies To</label>
                <input
                  type="text"
                  placeholder='"all" or specific label e.g. "Term 2 Fee"'
                  value={form.applies_to}
                  onChange={e => setForm(p => ({ ...p, applies_to: e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Notes (optional)</label>
                <textarea
                  rows={2}
                  placeholder="Reason for concession…"
                  value={form.notes}
                  onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              {/* Active toggle */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setForm(p => ({ ...p, is_active: !p.is_active }))}
                  className={`relative w-10 h-5 rounded-full transition-colors ${
                    form.is_active ? 'bg-teal-600' : 'bg-gray-300'
                  }`}
                >
                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                    form.is_active ? 'translate-x-5' : 'translate-x-0'
                  }`} />
                </button>
                <span className="text-sm text-gray-700">{form.is_active ? 'Active' : 'Inactive'}</span>
              </div>

              {msg && (
                <div className={`px-3 py-2 rounded-lg text-sm border ${
                  msg.type === 'success' ? 'bg-green-50 text-green-700 border-green-100' : 'bg-red-50 text-red-700 border-red-100'
                }`}>{msg.text}</div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-gray-100 flex gap-3 justify-end">
              <button
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition font-medium"
              >Cancel</button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 rounded-xl hover:bg-teal-800 transition disabled:opacity-60"
              >{saving ? 'Saving…' : editing ? 'Save Changes' : 'Create'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
