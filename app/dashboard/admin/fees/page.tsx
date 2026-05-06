// app/dashboard/admin/fees/page.tsx
'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

type Student = { id: string; name: string; email: string }
type Installment = {
  id: string
  student_id: string
  student_name: string
  description: string
  amount: number
  due_date: string
  status: 'PAID' | 'UNPAID'
  paid_at: string | null
  payment_mode: string | null
}

const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card', 'Other']

export default function FeesPage() {
  const [students, setStudents] = useState<Student[]>([])
  const [installments, setInstallments] = useState<Installment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Filters
  const [filterStudent, setFilterStudent] = useState('')
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'PAID' | 'UNPAID'>('ALL')
  const [search, setSearch] = useState('')

  // Add installment form
  const [showAdd, setShowAdd] = useState(false)
  const [addForm, setAddForm] = useState({
    student_id: '', description: '', amount: '', due_date: '',
  })
  const [adding, setAdding] = useState(false)

  // Mark paid modal
  const [markPaidTarget, setMarkPaidTarget] = useState<Installment | null>(null)
  const [paymentMode, setPaymentMode] = useState('Cash')
  const [marking, setMarking] = useState(false)

  // Edit modal
  const [editTarget, setEditTarget] = useState<Installment | null>(null)
  const [editForm, setEditForm] = useState({
    description: '', amount: '', due_date: '',
  })
  const [editSaving, setEditSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [{ data: studentData }, { data: feeData }] = await Promise.all([
      supabase.from('users').select('id, name, email').eq('role', 'student').order('name'),
      supabase.from('fee_installments')
        .select('id, student_id, description, amount, due_date, status, paid_at, payment_mode, users(name)')
        .order('due_date', { ascending: false }),
    ])

    setStudents(studentData ?? [])
    setInstallments((feeData ?? []).map((f: any) => ({
      ...f,
      student_name: f.users?.name ?? '—',
    })))
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = useMemo(() => {
    let result = installments
    if (filterStudent) result = result.filter(f => f.student_id === filterStudent)
    if (filterStatus !== 'ALL') result = result.filter(f => f.status === filterStatus)
    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(f =>
        f.student_name.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q)
      )
    }
    return result
  }, [installments, filterStudent, filterStatus, search])

  // Stats
  const totalDue = useMemo(() =>
    installments.filter(f => f.status === 'UNPAID').reduce((s, f) => s + Number(f.amount), 0),
    [installments])
  const totalCollected = useMemo(() =>
    installments.filter(f => f.status === 'PAID').reduce((s, f) => s + Number(f.amount), 0),
    [installments])
  const overdueCount = useMemo(() =>
    installments.filter(f => f.status === 'UNPAID' && new Date(f.due_date) < new Date()).length,
    [installments])

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!addForm.student_id || !addForm.amount || !addForm.due_date) {
      setError('Student, amount and due date are required.')
      return
    }
    setAdding(true); setError(''); setSuccess('')

    const { error } = await supabase.from('fee_installments').insert({
      student_id: addForm.student_id,
      description: addForm.description || 'Fee Installment',
      amount: parseFloat(addForm.amount),
      due_date: addForm.due_date,
      status: 'UNPAID',
    })

    if (error) setError(error.message)
    else {
      setSuccess('Installment added.')
      setAddForm({ student_id: '', description: '', amount: '', due_date: '' })
      setShowAdd(false)
      await load()
    }
    setAdding(false)
  }

  async function handleMarkPaid(e: React.FormEvent) {
    e.preventDefault()
    if (!markPaidTarget) return
    setMarking(true)

    const { error } = await supabase.from('fee_installments').update({
      status: 'PAID',
      paid_at: new Date().toISOString(),
      payment_mode: paymentMode,
    }).eq('id', markPaidTarget.id)

    if (error) setError(error.message)
    else {
      setSuccess(`Marked as paid — ${markPaidTarget.student_name}`)
      setMarkPaidTarget(null)
      await load()
    }
    setMarking(false)
  }

  async function handleMarkUnpaid(id: string) {
    if (!confirm('Mark this installment as unpaid?')) return
    const { error } = await supabase.from('fee_installments').update({
      status: 'UNPAID', paid_at: null, payment_mode: null,
    }).eq('id', id)
    if (error) setError(error.message)
    else await load()
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete this installment for ${name}?`)) return
    const { error } = await supabase.from('fee_installments').delete().eq('id', id)
    if (error) setError(error.message)
    else await load()
  }

  async function handleEditSave(e: React.FormEvent) {
    e.preventDefault()
    if (!editTarget) return
    setEditSaving(true)

    const { error } = await supabase.from('fee_installments').update({
      description: editForm.description,
      amount: parseFloat(editForm.amount),
      due_date: editForm.due_date,
    }).eq('id', editTarget.id)

    if (error) setError(error.message)
    else { setEditTarget(null); await load() }
    setEditSaving(false)
  }

  const isOverdue = (inst: Installment) =>
    inst.status === 'UNPAID' && new Date(inst.due_date) < new Date()

  return (
    <div className="space-y-5 max-w-6xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Fees</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage installments and payments</p>
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white
                     text-sm font-semibold rounded-lg transition"
        >
          {showAdd ? 'Cancel' : '+ Add Installment'}
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs text-gray-500">Total Collected</p>
          <p className="text-xl font-bold text-green-700 mt-1 tabular-nums">
            ₹{totalCollected.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs text-gray-500">Total Pending</p>
          <p className="text-xl font-bold text-amber-600 mt-1 tabular-nums">
            ₹{totalDue.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-gray-500">Overdue Installments</p>
          <p className={`text-xl font-bold mt-1 tabular-nums ${overdueCount > 0 ? 'text-red-600' : 'text-gray-700'}`}>
            {overdueCount}
          </p>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {error}
        </div>
      )}
      {success && (
        <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
          ✅ {success}
        </div>
      )}

      {/* Add form */}
      {showAdd && (
        <form onSubmit={handleAdd}
              className="bg-white border border-blue-200 rounded-xl px-6 py-5 space-y-4">
          <h2 className="text-sm font-semibold text-gray-700">New Installment</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">Student *</label>
              <select value={addForm.student_id}
                      onChange={e => setAddForm(p => ({ ...p, student_id: e.target.value }))}
                      className={INPUT} required disabled={adding}>
                <option value="">Select student…</option>
                {students.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <input type="text" value={addForm.description}
                     onChange={e => setAddForm(p => ({ ...p, description: e.target.value }))}
                     placeholder="e.g. Term 1 Fee" className={INPUT} disabled={adding} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Amount (₹) *</label>
              <input type="number" value={addForm.amount} min={1} required
                     onChange={e => setAddForm(p => ({ ...p, amount: e.target.value }))}
                     placeholder="15000" className={INPUT} disabled={adding} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Due Date *</label>
              <input type="date" value={addForm.due_date} required
                     onChange={e => setAddForm(p => ({ ...p, due_date: e.target.value }))}
                     className={INPUT} disabled={adding} />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowAdd(false)}
                    className="text-sm text-gray-500 hover:text-gray-800">Cancel</button>
            <button type="submit" disabled={adding}
                    className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white
                               text-sm font-semibold rounded-lg transition disabled:opacity-60">
              {adding ? 'Adding…' : 'Add Installment'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input type="text" placeholder="Search student or description…"
               value={search} onChange={e => setSearch(e.target.value)}
               className={INPUT + ' flex-1'} />
        <select value={filterStudent}
                onChange={e => setFilterStudent(e.target.value)}
                className={INPUT + ' sm:w-48'}>
          <option value="">All Students</option>
          {students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div className="flex rounded-lg border border-gray-300 overflow-hidden text-sm">
          {(['ALL', 'UNPAID', 'PAID'] as const).map(s => (
            <button key={s} onClick={() => setFilterStatus(s)}
                    className={`px-4 py-2 font-medium transition
                      ${filterStatus === s
                        ? 'bg-blue-700 text-white'
                        : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Mark Paid modal */}
      {markPaidTarget && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h2 className="text-base font-semibold text-gray-900">Mark as Paid</h2>
            <div className="text-sm text-gray-600 space-y-1">
              <p><span className="font-medium">Student:</span> {markPaidTarget.student_name}</p>
              <p><span className="font-medium">Amount:</span> ₹{Number(markPaidTarget.amount).toLocaleString('en-IN')}</p>
              <p><span className="font-medium">Description:</span> {markPaidTarget.description}</p>
            </div>
            <form onSubmit={handleMarkPaid} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Payment Mode</label>
                <select value={paymentMode} onChange={e => setPaymentMode(e.target.value)}
                        className={INPUT}>
                  {PAYMENT_MODES.map(m => <option key={m}>{m}</option>)}
                </select>
              </div>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setMarkPaidTarget(null)}
                        className="flex-1 py-2 border border-gray-300 rounded-lg text-sm
                                   text-gray-700 hover:bg-gray-50 transition">
                  Cancel
                </button>
                <button type="submit" disabled={marking}
                        className="flex-1 py-2 bg-green-600 hover:bg-green-700 text-white
                                   text-sm font-semibold rounded-lg transition disabled:opacity-60">
                  {marking ? 'Saving…' : 'Confirm Paid'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit modal */}
      {editTarget && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h2 className="text-base font-semibold text-gray-900">Edit Installment</h2>
            <form onSubmit={handleEditSave} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <input type="text" value={editForm.description}
                       onChange={e => setEditForm(p => ({ ...p, description: e.target.value }))}
                       className={INPUT} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Amount (₹)</label>
                <input type="number" value={editForm.amount} min={1}
                       onChange={e => setEditForm(p => ({ ...p, amount: e.target.value }))}
                       className={INPUT} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Due Date</label>
                <input type="date" value={editForm.due_date}
                       onChange={e => setEditForm(p => ({ ...p, due_date: e.target.value }))}
                       className={INPUT} />
              </div>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setEditTarget(null)}
                        className="flex-1 py-2 border border-gray-300 rounded-lg text-sm
                                   text-gray-700 hover:bg-gray-50 transition">
                  Cancel
                </button>
                <button type="submit" disabled={editSaving}
                        className="flex-1 py-2 bg-blue-700 hover:bg-blue-800 text-white
                                   text-sm font-semibold rounded-lg transition disabled:opacity-60">
                  {editSaving ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="divide-y">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex gap-4 px-5 py-4 animate-pulse">
                <div className="h-4 bg-gray-200 rounded flex-1" />
                <div className="h-4 bg-gray-100 rounded w-24" />
                <div className="h-4 bg-gray-100 rounded w-16" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-14">
            <p className="text-3xl mb-3">💰</p>
            <p className="text-gray-500 text-sm font-medium">No installments found</p>
          </div>
        ) : (
          <>
            {/* Table head */}
            <div className="hidden md:grid grid-cols-[1fr_1fr_100px_110px_80px_140px]
                            px-5 py-3 bg-gray-50 border-b border-gray-200
                            text-xs font-semibold text-gray-500 uppercase tracking-wide">
              <span>Student</span>
              <span>Description</span>
              <span>Amount</span>
              <span>Due Date</span>
              <span>Status</span>
              <span className="text-right">Actions</span>
            </div>

            <div className="divide-y divide-gray-50">
              {filtered.map(f => (
                <div key={f.id}
                     className={`grid md:grid-cols-[1fr_1fr_100px_110px_80px_140px]
                                 px-5 py-3.5 items-center gap-2
                                 hover:bg-gray-50 transition
                                 ${isOverdue(f) ? 'border-l-2 border-red-400' : ''}`}>
                  <p className="text-sm font-medium text-gray-900">{f.student_name}</p>
                  <p className="text-sm text-gray-600">{f.description}</p>
                  <p className="text-sm font-semibold text-gray-900 tabular-nums">
                    ₹{Number(f.amount).toLocaleString('en-IN')}
                  </p>
                  <div>
                    <p className="text-xs text-gray-600">
                      {new Date(f.due_date).toLocaleDateString('en-IN')}
                    </p>
                    {isOverdue(f) && (
                      <p className="text-xs text-red-500 font-medium">Overdue</p>
                    )}
                  </div>
                  <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full
                    ${f.status === 'PAID'
                      ? 'bg-green-50 text-green-700'
                      : 'bg-amber-50 text-amber-700'}`}>
                    {f.status}
                  </span>
                  <div className="flex items-center justify-end gap-2 flex-wrap">
                    {f.status === 'UNPAID' ? (
                      <button
                        onClick={() => setMarkPaidTarget(f)}
                        className="text-xs text-green-600 hover:underline font-medium"
                      >
                        Mark Paid
                      </button>
                    ) : (
                      <button
                        onClick={() => handleMarkUnpaid(f.id)}
                        className="text-xs text-gray-400 hover:underline"
                      >
                        Undo
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setEditTarget(f)
                        setEditForm({
                          description: f.description,
                          amount: f.amount.toString(),
                          due_date: f.due_date,
                        })
                      }}
                      className="text-xs text-blue-600 hover:underline font-medium"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(f.id, f.student_name)}
                      className="text-xs text-red-400 hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

const INPUT = `w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white transition`