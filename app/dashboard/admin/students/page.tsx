// app/dashboard/admin/students/page.tsx
'use client'

import { useEffect, useState, useMemo, useRef } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { statusChange } from '@/lib/studentStatus'
import CloseOnEscape from '@/components/ui/CloseOnEscape'

const supabase = createClient()

type Student = {
  id: string
  name: string | null
  student_code: string | null
  class_level: number | null
  stream: string | null
  phone: string | null
  parent_phone_whatsapp: string | null
  account_status: string | null
  is_login_enabled: boolean | null
  batch_id: string | null
  batch_name?: string | null
  created_at: string
  login_email: string | null
  admission_date: string | null
  gender: string | null
  dob: string | null
  address: string | null
  school_name: string | null
}

const STATUS_COLORS: Record<string, string> = {
  ACTIVE:    'bg-green-50 text-green-700 border-green-100',
  SUSPENDED: 'bg-red-50 text-red-700 border-red-100',
  LEFT:      'bg-gray-100 text-gray-500 border-gray-200',
  PENDING:   'bg-amber-50 text-amber-700 border-amber-200',
}

const CSV_HEADERS = [
  'student_code','name','batch_name','admission_date',
  'phone','gender','dob','address','class_level','stream','school_name',
]

function parseCSV(text: string): Record<string, string>[] {
  const lines = text.trim().split(/\r?\n/)
  if (lines.length < 2) return []
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/[^a-z_]/g, '_'))
  return lines.slice(1).map(line => {
    const values: string[] = []
    let cur = ''
    let inQuote = false
    for (const ch of line) {
      if (ch === '"') { inQuote = !inQuote }
      else if (ch === ',' && !inQuote) { values.push(cur); cur = '' }
      else cur += ch
    }
    values.push(cur)
    const row: Record<string, string> = {}
    headers.forEach((h, i) => { row[h] = (values[i] ?? '').trim() })
    return row
  }).filter(r => Object.values(r).some(v => v !== ''))
}

type SortKey = 'name' | 'class_level' | 'admission_date' | 'created_at'
type SortDir = 'asc' | 'desc'

export default function StudentsListPage() {
  const [students, setStudents]     = useState<Student[]>([])
  const [batches, setBatches]       = useState<{ id: string; name: string }[]>([])
  const [loading, setLoading]       = useState(true)
  const [search, setSearch]         = useState('')
  const [filterBatch, setFilterBatch]   = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [deleting, setDeleting]     = useState<string | null>(null)
  const [statusUpdating, setStatusUpdating] = useState<string | null>(null)
  const [message, setMessage]       = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [sortKey, setSortKey]       = useState<SortKey>('name')
  const [sortDir, setSortDir]       = useState<SortDir>('asc')

  // Bulk select
  const [selected, setSelected]     = useState<Set<string>>(new Set())
  const [bulkLoading, setBulkLoading] = useState(false)
  const [showBulkMenu, setShowBulkMenu] = useState(false)

  // CSV import modal
  const [showImport, setShowImport]         = useState(false)
  const [importMode, setImportMode]         = useState<'append' | 'replace'>('append')
  const [importFile, setImportFile]         = useState<File | null>(null)
  const [importPreview, setImportPreview]   = useState<Record<string, string>[]>([])
  const [importErrors, setImportErrors]     = useState<string[]>([])
  const [importing, setImporting]           = useState(false)
  const [replaceConfirm, setReplaceConfirm] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { loadData() }, [])

  async function loadData() {
    setLoading(true)
    const [{ data: batchData }, { data: studentData, error }] = await Promise.all([
      supabase.from('batches').select('id, name').order('name'),
      supabase
        .from('students')
        .select(`id, name, student_code, class_level, stream,
          phone, login_email, parent_phone_whatsapp, account_status,
          is_login_enabled, batch_id, created_at, admission_date,
          gender, dob, address, school_name, batches(name)`)
        .order('name'),
    ])
    if (error) console.error('Students load error:', error.message)
    setBatches(batchData ?? [])
    setStudents((studentData ?? []).map((s: any) => ({ ...s, batch_name: s.batches?.name ?? null })))
    setLoading(false)
  }

  // ── Sort helper ─────────────────────────────────────────────────────────────
  function handleSort(key: SortKey) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }
  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <span className="text-gray-300 ml-1">⇅</span>
    return <span className="text-blue-500 ml-1">{sortDir === 'asc' ? '↑' : '↓'}</span>
  }

  // ── Inline status toggle ─────────────────────────────────────────────────────
  async function handleStatusChange(id: string, status: string) {
    setStatusUpdating(id)
    const changes = statusChange(students.find(s => s.id === id)?.account_status, status)
    const { error } = await supabase.from('students').update(changes).eq('id', id)
    if (error) showMsg('error', `Status update failed: ${error.message}`)
    else setStudents(prev => prev.map(s => s.id === id ? { ...s, ...changes } : s))
    setStatusUpdating(null)
  }

  // ── Single delete ────────────────────────────────────────────────────────────
  async function handleDelete(id: string, name: string | null) {
    if (!confirm(`Delete "${name ?? 'this student'}"? This cannot be undone.`)) return
    setDeleting(id)
    const { error } = await supabase.from('students').delete().eq('id', id)
    if (error) showMsg('error', `Delete failed: ${error.message}`)
    else { showMsg('success', `"${name}" removed.`); setStudents(prev => prev.filter(s => s.id !== id)) }
    setDeleting(null)
  }

  // ── Bulk actions ─────────────────────────────────────────────────────────────
  function toggleSelect(id: string) {
    setSelected(prev => { const n = new Set(prev); if (n.has(id)) { n.delete(id) } else { n.add(id) }; return n })
  }
  function toggleAll() {
    if (selected.size === filtered.length) setSelected(new Set())
    else setSelected(new Set(filtered.map(s => s.id)))
  }

  async function bulkDelete() {
    if (!confirm(`Delete ${selected.size} student(s)? This cannot be undone.`)) return
    setBulkLoading(true)
    const ids = [...selected]
    const { error } = await supabase.from('students').delete().in('id', ids)
    if (error) showMsg('error', `Bulk delete failed: ${error.message}`)
    else {
      showMsg('success', `${ids.length} student(s) deleted.`)
      setStudents(prev => prev.filter(s => !ids.includes(s.id)))
      setSelected(new Set())
    }
    setBulkLoading(false)
    setShowBulkMenu(false)
  }

  async function bulkSetStatus(status: string) {
    setBulkLoading(true)
    const ids = [...selected]
    // Pending students also need their login opened, so they are saved separately
    const pending = ids.filter(id => students.find(s => s.id === id)?.account_status === 'PENDING')
    const others  = ids.filter(id => !pending.includes(id))
    const results = await Promise.all([
      pending.length > 0 ? supabase.from('students').update(statusChange('PENDING', status)).in('id', pending) : null,
      others.length  > 0 ? supabase.from('students').update({ account_status: status }).in('id', others) : null,
    ])
    const error = results.find(r => r?.error)?.error
    if (error) showMsg('error', `Status update failed: ${error.message}`)
    else {
      showMsg('success', `${ids.length} student(s) set to ${status}.`)
      setStudents(prev => prev.map(s => ids.includes(s.id) ? { ...s, ...statusChange(s.account_status, status) } : s))
      setSelected(new Set())
    }
    setBulkLoading(false)
    setShowBulkMenu(false)
  }

  // ── CSV Export ───────────────────────────────────────────────────────────────
  function exportCSV() {
    const rows = [CSV_HEADERS.join(',')]
    students.forEach(s => {
      rows.push([
        s.student_code ?? '', s.name ?? '', s.batch_name ?? '',
        s.admission_date ?? '', s.phone ?? '', s.gender ?? '',
        s.dob ?? '', s.address ?? '', s.class_level ?? '',
        s.stream ?? '', s.school_name ?? '',
      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
    })
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'students.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  // ── CSV Import ───────────────────────────────────────────────────────────────
  function downloadTemplate() {
    const sample = [
      CSV_HEADERS.join(','),
      'BC001,Rahul Sharma,11th NEET,2026-06-01,9876543210,Male,2010-03-15,Pune,11,NEET,DPS',
      'BC002,Priya Patel,10th Foundation,2026-06-01,9123456789,Female,,Nashik,10,FOUNDATION,Lexicon',
    ].join('\n')
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'students_template.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setImportFile(file)
    setImportErrors([])
    const text = await file.text()
    const parsed = parseCSV(text)
    if (parsed.length === 0) {
      setImportErrors(['File appears empty or headers are missing'])
      setImportPreview([])
      return
    }
    setImportPreview(parsed.slice(0, 5))
  }

  async function handleImport() {
    if (!importFile) return
    if (importMode === 'replace' && replaceConfirm !== 'REPLACE') {
      setImportErrors(['Type REPLACE in the confirmation box to proceed'])
      return
    }
    setImporting(true)
    setImportErrors([])
    const text = await importFile.text()
    const rows = parseCSV(text)
    const res = await fetch('/api/admin/import-students', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows, mode: importMode }),
    })
    const data = await res.json()
    if (!res.ok) {
      setImportErrors(data.details ?? [data.error ?? 'Import failed'])
    } else {
      showMsg('success', `✅ ${data.imported} student(s) imported successfully.`)
      setShowImport(false)
      setImportFile(null)
      setImportPreview([])
      setReplaceConfirm('')
      if (fileInputRef.current) fileInputRef.current.value = ''
      await loadData()
    }
    setImporting(false)
  }

  function showMsg(type: 'success' | 'error', text: string) {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 5000)
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = students.filter(s => {
      const matchSearch = !q || [s.name, s.student_code, s.login_email,
        s.class_level?.toString(), s.stream, s.phone, s.batch_name, s.school_name,
      ].some(v => v?.toLowerCase().includes(q))
      const matchBatch  = !filterBatch  || s.batch_id === filterBatch
      const status = s.account_status ?? 'ACTIVE'
      const matchStatus = !filterStatus || (filterStatus === 'PENDING'
        ? !['ACTIVE', 'SUSPENDED', 'LEFT'].includes(status)
        : status === filterStatus)
      return matchSearch && matchBatch && matchStatus
    })
    list = [...list].sort((a, b) => {
      let av: any, bv: any
      if (sortKey === 'name')           { av = a.name ?? ''; bv = b.name ?? '' }
      else if (sortKey === 'class_level')    { av = a.class_level ?? 0; bv = b.class_level ?? 0 }
      else if (sortKey === 'admission_date') { av = a.admission_date ?? ''; bv = b.admission_date ?? '' }
      else                               { av = a.created_at; bv = b.created_at }
      if (av < bv) return sortDir === 'asc' ? -1 : 1
      if (av > bv) return sortDir === 'asc' ? 1 : -1
      return 0
    })
    return list
  }, [students, search, filterBatch, filterStatus, sortKey, sortDir])

  // Summary counts
  const activeCount    = students.filter(s => (s.account_status ?? 'ACTIVE') === 'ACTIVE').length
  const suspendedCount = students.filter(s => s.account_status === 'SUSPENDED').length
  const leftCount      = students.filter(s => s.account_status === 'LEFT').length
  // Self-registered students awaiting approval, plus any unrecognised status,
  // so the cards always add up to Total.
  const pendingCount   = students.length - activeCount - suspendedCount - leftCount

  const allSelected  = filtered.length > 0 && selected.size === filtered.length
  const someSelected = selected.size > 0

  const closeImport = () => {
    setShowImport(false); setImportFile(null); setImportPreview([])
    setImportErrors([]); setReplaceConfirm('')
  }

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Students</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {filtered.length} student{filtered.length !== 1 ? 's' : ''} shown
            {someSelected && ` · ${selected.size} selected`}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={exportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300
                       bg-white text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition">
            ⬇ Export CSV
          </button>
          <button onClick={() => setShowImport(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300
                       bg-white text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition">
            ⬆ Import CSV
          </button>
          <Link href="/dashboard/admin/students/create"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white
                       text-sm font-semibold rounded-lg hover:bg-blue-800 transition">
            + Add Student
          </Link>
        </div>
      </div>

      {/* ── Summary Bar ── */}
      {!loading && students.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white border border-gray-200 rounded-xl px-4 py-3">
            <p className="text-xs text-gray-500 font-medium">Total</p>
            <p className="text-2xl font-bold text-gray-900 mt-0.5">{students.length}</p>
          </div>
          <div
            onClick={() => setFilterStatus(filterStatus === 'ACTIVE' ? '' : 'ACTIVE')}
            className={`bg-white border rounded-xl px-4 py-3 cursor-pointer transition hover:shadow-sm ${
              filterStatus === 'ACTIVE' ? 'border-green-400 bg-green-50' : 'border-gray-200'
            }`}>
            <p className="text-xs text-green-600 font-medium">Active</p>
            <p className="text-2xl font-bold text-green-700 mt-0.5">{activeCount}</p>
          </div>
          <div
            onClick={() => setFilterStatus(filterStatus === 'SUSPENDED' ? '' : 'SUSPENDED')}
            className={`bg-white border rounded-xl px-4 py-3 cursor-pointer transition hover:shadow-sm ${
              filterStatus === 'SUSPENDED' ? 'border-red-400 bg-red-50' : 'border-gray-200'
            }`}>
            <p className="text-xs text-red-500 font-medium">Suspended</p>
            <p className="text-2xl font-bold text-red-600 mt-0.5">{suspendedCount}</p>
          </div>
          <div
            onClick={() => setFilterStatus(filterStatus === 'LEFT' ? '' : 'LEFT')}
            className={`bg-white border rounded-xl px-4 py-3 cursor-pointer transition hover:shadow-sm ${
              filterStatus === 'LEFT' ? 'border-gray-400 bg-gray-100' : 'border-gray-200'
            }`}>
            <p className="text-xs text-gray-500 font-medium">Left</p>
            <p className="text-2xl font-bold text-gray-600 mt-0.5">{leftCount}</p>
          </div>
          <div
            onClick={() => setFilterStatus(filterStatus === 'PENDING' ? '' : 'PENDING')}
            className={`bg-white border rounded-xl px-4 py-3 cursor-pointer transition hover:shadow-sm ${
              filterStatus === 'PENDING' ? 'border-amber-400 bg-amber-50' : 'border-gray-200'
            }`}>
            <p className="text-xs text-amber-600 font-medium">Pending</p>
            <p className="text-2xl font-bold text-amber-700 mt-0.5">{pendingCount}</p>
          </div>
        </div>
      )}

      {/* ── Message ── */}
      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm border ${
          message.type === 'success'
            ? 'bg-green-50 text-green-700 border-green-100'
            : 'bg-red-50 text-red-700 border-red-100'
        }`}>{message.text}</div>
      )}

      {/* ── Bulk Action Bar ── */}
      {someSelected && (
        <div className="flex items-center gap-3 px-4 py-3 bg-blue-50 border border-blue-200 rounded-xl">
          <span className="text-sm font-medium text-blue-700">{selected.size} selected</span>
          <div className="flex-1" />
          <div className="relative">
            <button onClick={() => setShowBulkMenu(v => !v)} disabled={bulkLoading}
              className="px-3 py-1.5 text-sm font-medium bg-white border border-gray-300 rounded-lg hover:bg-gray-50">
              Bulk Actions ▾
            </button>
            {showBulkMenu && (
              <div className="absolute right-0 mt-1 w-52 bg-white border border-gray-200 rounded-xl shadow-lg z-20 overflow-hidden">
                <button onClick={() => bulkSetStatus('ACTIVE')}
                  className="w-full text-left px-4 py-2.5 text-sm text-green-700 hover:bg-green-50">✓ Set Active</button>
                <button onClick={() => bulkSetStatus('SUSPENDED')}
                  className="w-full text-left px-4 py-2.5 text-sm text-orange-700 hover:bg-orange-50">⏸ Set Suspended</button>
                <button onClick={() => bulkSetStatus('LEFT')}
                  className="w-full text-left px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50">↩ Set Left</button>
                <div className="border-t border-gray-100" />
                <button onClick={bulkDelete}
                  className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50">🗑 Delete Selected</button>
              </div>
            )}
          </div>
          <button onClick={() => setSelected(new Set())} className="text-sm text-gray-500 hover:text-gray-700">Clear</button>
        </div>
      )}

      {/* ── Filters ── */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input type="text" placeholder="Search name, code, email, school…"
            value={search} onChange={e => setSearch(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm
                       focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <select value={filterBatch} onChange={e => setFilterBatch(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm
                       focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">All Batches</option>
            {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm
                       focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="LEFT">Left</option>
            <option value="PENDING">Pending</option>
          </select>
        </div>
      </div>

      {/* ── Table ── */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="space-y-0 divide-y divide-gray-50">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4 animate-pulse">
                <div className="h-4 w-4 rounded bg-gray-200" />
                <div className="h-9 w-9 rounded-full bg-gray-200" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 bg-gray-200 rounded w-40" />
                  <div className="h-3 bg-gray-100 rounded w-24" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-400">
            <span className="text-4xl mb-3">🎓</span>
            <p className="text-sm font-medium text-gray-500">No students found</p>
            <p className="text-xs mt-1">Try clearing filters or add a new student</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-4 py-3">
                    <input type="checkbox" checked={allSelected} onChange={toggleAll}
                      className="rounded border-gray-300 text-blue-600" />
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">#</th>
                  <th
                    className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide cursor-pointer select-none hover:text-gray-700"
                    onClick={() => handleSort('name')}>
                    Student <SortIcon col="name" />
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Code</th>
                  <th
                    className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide cursor-pointer select-none hover:text-gray-700"
                    onClick={() => handleSort('class_level')}>
                    Class <SortIcon col="class_level" />
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Batch</th>
                  <th
                    className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide cursor-pointer select-none hover:text-gray-700"
                    onClick={() => handleSort('admission_date')}>
                    Admitted <SortIcon col="admission_date" />
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Contact</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Login</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map((s, i) => (
                  <tr key={s.id} className={`hover:bg-gray-50/70 transition-colors ${
                    selected.has(s.id) ? 'bg-blue-50' : ''
                  }`}>
                    <td className="px-4 py-3.5">
                      <input type="checkbox" checked={selected.has(s.id)} onChange={() => toggleSelect(s.id)}
                        className="rounded border-gray-300 text-blue-600" />
                    </td>
                    <td className="px-4 py-3.5 text-sm text-gray-400">{i + 1}</td>

                    {/* Student name + school */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                          (s.account_status ?? 'ACTIVE') === 'ACTIVE'
                            ? 'bg-blue-100 text-blue-700'
                            : s.account_status === 'SUSPENDED'
                            ? 'bg-red-100 text-red-600'
                            : 'bg-gray-100 text-gray-500'
                        }`}>
                          {s.name?.charAt(0).toUpperCase() ?? '?'}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-900 whitespace-nowrap">{s.name ?? '—'}</p>
                          <p className="text-xs text-gray-400">{s.school_name ?? s.login_email ?? '—'}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-sm text-gray-600 font-mono whitespace-nowrap">{s.student_code ?? '—'}</td>

                    {/* Class / Stream */}
                    <td className="px-4 py-3.5 text-sm text-gray-600 whitespace-nowrap">
                      {s.class_level ? `Cl. ${s.class_level === 13 ? 'Dropper' : s.class_level}` : '—'}
                      {s.stream ? <span className="text-gray-400"> / {s.stream}</span> : null}
                    </td>

                    <td className="px-4 py-3.5 text-sm text-gray-600 whitespace-nowrap">{s.batch_name ?? '—'}</td>

                    {/* Admitted date */}
                    <td className="px-4 py-3.5 text-sm text-gray-500 whitespace-nowrap">
                      {s.admission_date
                        ? new Date(s.admission_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })
                        : '—'}
                    </td>

                    {/* Contact — clickable phone + WhatsApp */}
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col gap-0.5">
                        {s.phone ? (
                          <a href={`tel:${s.phone}`}
                             className="text-xs text-blue-600 hover:underline whitespace-nowrap">📞 {s.phone}</a>
                        ) : <span className="text-xs text-gray-400">—</span>}
                        {s.parent_phone_whatsapp && (
                          <a href={`https://wa.me/91${s.parent_phone_whatsapp.replace(/\D/g, '')}`}
                             target="_blank" rel="noopener noreferrer"
                             className="text-xs text-green-600 hover:underline whitespace-nowrap">💬 {s.parent_phone_whatsapp}</a>
                        )}
                      </div>
                    </td>

                    {/* Inline status dropdown */}
                    <td className="px-4 py-3.5">
                      <select
                        value={s.account_status ?? 'ACTIVE'}
                        disabled={statusUpdating === s.id}
                        onChange={e => handleStatusChange(s.id, e.target.value)}
                        className={`text-xs font-medium border rounded-full px-2 py-0.5 focus:outline-none
                          focus:ring-2 focus:ring-blue-400 cursor-pointer transition disabled:opacity-50 ${
                            STATUS_COLORS[s.account_status ?? 'ACTIVE'] ?? STATUS_COLORS.ACTIVE
                          }`}>
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="SUSPENDED">SUSPENDED</option>
                        <option value="LEFT">LEFT</option>
                        {s.account_status && !['ACTIVE', 'SUSPENDED', 'LEFT'].includes(s.account_status) && (
                          <option value={s.account_status}>{s.account_status}</option>
                        )}
                      </select>
                    </td>

                    {/* Login enabled dot */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <span className={`inline-block h-2 w-2 rounded-full ${
                          s.is_login_enabled ? 'bg-green-500' : 'bg-gray-300'
                        }`} />
                        <span className="text-xs text-gray-400">{s.is_login_enabled ? 'On' : 'Off'}</span>
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <Link href={`/dashboard/admin/students/${s.id}/edit`}
                          className="text-xs text-blue-600 hover:underline font-medium">Edit</Link>
                        <Link href={`/dashboard/admin/student-accounts?search=${encodeURIComponent(s.login_email ?? s.name ?? '')}`}
                          className="text-xs text-violet-600 hover:underline font-medium">Account</Link>
                        <button onClick={() => handleDelete(s.id, s.name)}
                          disabled={deleting === s.id}
                          className="text-xs text-red-500 hover:underline font-medium disabled:opacity-50">
                          {deleting === s.id ? '…' : 'Delete'}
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

      {/* ── CSV Import Modal ── */}
      {showImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <CloseOnEscape onClose={closeImport} />
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Import Students from CSV</h2>
                <p className="text-sm text-gray-500 mt-0.5">Upload a CSV to add or replace students</p>
              </div>
              <button onClick={closeImport} className="text-gray-400 hover:text-gray-600 text-xl font-bold">✕</button>
            </div>
            <div className="px-6 py-5 space-y-5">

              {/* Template */}
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex items-start gap-3">
                <span className="text-2xl">📋</span>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-blue-800">Required CSV format</p>
                  <p className="text-xs text-blue-600 mt-0.5">
                    Columns: student_code, name*, batch_name, admission_date (YYYY-MM-DD),
                    phone, gender, dob (YYYY-MM-DD), address, class_level, stream, school_name
                  </p>
                  <p className="text-xs text-blue-500 mt-1">* Required. batch_name must exactly match an existing batch.</p>
                </div>
                <button onClick={downloadTemplate}
                  className="flex-shrink-0 px-3 py-1.5 text-xs font-semibold text-blue-700 border border-blue-300 bg-white rounded-lg hover:bg-blue-50">
                  ⬇ Template
                </button>
              </div>

              {/* Mode */}
              <div>
                <p className="text-sm font-semibold text-gray-700 mb-2">Import Mode</p>
                <div className="grid grid-cols-2 gap-3">
                  <label className={`flex flex-col gap-1 p-4 border-2 rounded-xl cursor-pointer transition ${
                    importMode === 'append' ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                  }`}>
                    <input type="radio" name="mode" value="append" checked={importMode === 'append'}
                      onChange={() => setImportMode('append')} className="sr-only" />
                    <span className="font-semibold text-sm text-gray-900">➕ Add / Update</span>
                    <span className="text-xs text-gray-500">Adds new students. Updates existing ones by student_code. Safe.</span>
                  </label>
                  <label className={`flex flex-col gap-1 p-4 border-2 rounded-xl cursor-pointer transition ${
                    importMode === 'replace' ? 'border-red-500 bg-red-50' : 'border-gray-200 hover:border-gray-300'
                  }`}>
                    <input type="radio" name="mode" value="replace" checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')} className="sr-only" />
                    <span className="font-semibold text-sm text-gray-900">♻ Replace All</span>
                    <span className="text-xs text-gray-500">Deletes ALL existing students and imports fresh. Use carefully!</span>
                  </label>
                </div>
              </div>

              {importMode === 'replace' && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                  <p className="text-sm font-semibold text-red-700 mb-2">⚠️ Danger Zone</p>
                  <p className="text-xs text-red-600 mb-3">
                    This will permanently delete ALL {students.length} existing students. Cannot be undone.
                  </p>
                  <input type="text" placeholder="Type REPLACE to confirm"
                    value={replaceConfirm} onChange={e => setReplaceConfirm(e.target.value)}
                    className="w-full px-3 py-2 border border-red-300 rounded-lg text-sm
                               focus:outline-none focus:ring-2 focus:ring-red-400" />
                </div>
              )}

              <div>
                <p className="text-sm font-semibold text-gray-700 mb-2">Select CSV File</p>
                <input ref={fileInputRef} type="file" accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="block w-full text-sm text-gray-600
                             file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0
                             file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700
                             hover:file:bg-blue-100" />
              </div>

              {importPreview.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-gray-700 mb-2">Preview (first {importPreview.length} rows)</p>
                  <div className="overflow-x-auto border border-gray-200 rounded-xl">
                    <table className="min-w-full text-xs">
                      <thead className="bg-gray-50">
                        <tr>{Object.keys(importPreview[0]).map(h => (
                          <th key={h} className="px-3 py-2 text-left font-semibold text-gray-500">{h}</th>
                        ))}</tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {importPreview.map((row, i) => (
                          <tr key={i}>{Object.values(row).map((v, j) => (
                            <td key={j} className="px-3 py-2 text-gray-700">{v || '—'}</td>
                          ))}</tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {importErrors.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                  <p className="text-sm font-semibold text-red-700 mb-2">Errors found:</p>
                  <ul className="space-y-1">
                    {importErrors.map((e, i) => <li key={i} className="text-xs text-red-600">• {e}</li>)}
                  </ul>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button onClick={closeImport}
                  className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">
                  Cancel
                </button>
                <button onClick={handleImport}
                  disabled={!importFile || importing || (importMode === 'replace' && replaceConfirm !== 'REPLACE')}
                  className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg
                             hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition">
                  {importing ? 'Importing…' : `Import${importMode === 'replace' ? ' (Replace All)' : ''}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
