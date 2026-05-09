// app/dashboard/admin/fees/page.tsx
'use client'

import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import ReceiptModal from '@/components/admin/ReceiptModal'

const supabase = createClient()

/* ─── Types ──────────────────────────────────────────────────────────────────── */
type FeeRecord = {
  id: string
  student_id: string
  student_name: string
  student_code: string | null
  batch_name: string | null
  batch_id: string | null
  installment_no: number
  label: string | null
  due_date: string
  amount: number
  status: string
  payment_request_status: string
  payment_requested_at: string | null
  payment_request_note: string | null
  payment_method: string | null
  paid_at: string | null
  approval_note: string | null
}

type Batch = { id: string; name: string }
type StudentOverride = { amount: string; due_date: string }

/* ─── Constants ─────────────────────────────────────────────────────────────── */
const STATUS_COLORS: Record<string, string> = {
  paid:    'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  overdue: 'bg-red-50 text-red-700 border-red-200',
  waived:  'bg-gray-100 text-gray-600 border-gray-200',
}
const REQ_COLORS: Record<string, string> = {
  REQUESTED: 'bg-blue-50 text-blue-700 border-blue-200',
  APPROVED:  'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED:  'bg-red-50 text-red-700 border-red-200',
  NONE:      'bg-gray-100 text-gray-500 border-gray-200',
}
const PAYMENT_METHODS = ['cash','upi','bank_transfer','cheque','dd','online','other']
const PAYMENT_METHOD_LABELS: Record<string,string> = {
  cash:'Cash', upi:'UPI', bank_transfer:'Bank Transfer',
  cheque:'Cheque', dd:'Demand Draft', online:'Online', other:'Other',
}

/* ═══════════════════════════════════════════════════════════════════════════════ */
export default function AdminFeesPage() {
  const [fees, setFees]                 = useState<FeeRecord[]>([])
  const [batches, setBatches]           = useState<Batch[]>([])
  const [allStudents, setAllStudents]   = useState<{id:string;name:string;batch_id:string|null}[]>([])
  const [loading, setLoading]           = useState(true)
  const today = new Date().toISOString().split('T')[0]

  /* ── Filters ── */
  const [search, setSearch]             = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterRequest, setFilterRequest] = useState('all')
  const [filterBatch, setFilterBatch]   = useState('all')

  /* ── Multi-select ── */
  const [selected, setSelected]         = useState<Set<string>>(new Set())
  const [bulkModal, setBulkModal]       = useState<'mark_paid'|'reject'|'waive'|null>(null)
  const [bulkMethod, setBulkMethod]     = useState('cash')
  const [bulkNote, setBulkNote]         = useState('')
  const [bulking, setBulking]           = useState(false)

  /* ── Single action modal ── */
  const [actionModal, setActionModal]   = useState<{fee:FeeRecord;type:'approve'|'reject'|'mark_paid'|'waive'}|null>(null)
  const [actionNote, setActionNote]     = useState('')
  const [actionMethod, setActionMethod] = useState('cash')
  const [actioning, setActioning]       = useState(false)

  /* ── Receipt modal ── */
  const [receiptData, setReceiptData]   = useState<null | {
    student_name: string; student_code?: string | null; batch_name?: string | null;
    installment_no: number; label?: string | null; amount: number;
    paid_at?: string | null; payment_method?: string | null; approval_note?: string | null;
  }>(null)

  /* ── Add single installment ── */
  const [showAddForm, setShowAddForm]   = useState(false)
  const [addForm, setAddForm]           = useState({ student_id:'', label:'', installment_no:'', due_date:'', amount:'', notes:'', status:'pending' })
  const [adding, setAdding]             = useState(false)
  const [dupWarning, setDupWarning]     = useState(false)

  /* ── Batch generate modal ── */
  const [showBatchGen, setShowBatchGen] = useState(false)
  const [batchGenForm, setBatchGenForm] = useState({ batch_id:'', label:'', installment_no:'', due_date:'', default_amount:'', notes:'' })
  const [batchStudents, setBatchStudents] = useState<{id:string;name:string}[]>([])
  const [overrides, setOverrides]       = useState<Record<string, StudentOverride>>({})
  const [generating, setGenerating]     = useState(false)

  /* ── Per-student drill-down ── */
  const [drillStudent, setDrillStudent] = useState<string|null>(null)

  /* ── Batch hover tooltip ── */
  const [showBatchTooltip, setShowBatchTooltip] = useState(false)
  const tooltipRef = useRef<HTMLDivElement>(null)

  /* ── Toast ── */
  const [toast, setToast]               = useState<{msg:string;type:'success'|'error'}|null>(null)

  const showToast = (msg:string, type:'success'|'error'='success') => {
    setToast({msg,type})
    setTimeout(() => setToast(null), 3500)
  }

  /* ─── Load ───────────────────────────────────────────────────────────────── */
  const loadFees = useCallback(async () => {
    setLoading(true)
    const [{ data: batchData }, { data: studentData }, { data: feeData, error }] = await Promise.all([
      supabase.from('batches').select('id, name').order('name'),
      supabase.from('students').select('id, name, batch_id').eq('account_status', 'ACTIVE').order('name'),
      supabase
        .from('fee_installments')
        .select(`id, student_id, installment_no, label, due_date, amount,
          status, payment_request_status, payment_requested_at,
          payment_request_note, payment_method, paid_at, approval_note,
          students(name, student_code, batch_id, batches(name))`)
        .order('due_date', { ascending: false }),
    ])

    if (error) { console.error(error); setLoading(false); return }

    setBatches(batchData ?? [])
    setAllStudents((studentData ?? []).map((s:any) => ({ id: s.id, name: s.name, batch_id: s.batch_id })))

    const mapped: FeeRecord[] = (feeData ?? []).map((f:any) => ({
      id: f.id,
      student_id: f.student_id,
      student_name: f.students?.name ?? '—',
      student_code: f.students?.student_code ?? null,
      batch_name: f.students?.batches?.name ?? null,
      batch_id: f.students?.batch_id ?? null,
      installment_no: f.installment_no,
      label: f.label,
      due_date: f.due_date,
      amount: Number(f.amount),
      status: f.status ?? 'pending',
      payment_request_status: (f.payment_request_status ?? 'NONE').toUpperCase(),
      payment_requested_at: f.payment_requested_at,
      payment_request_note: f.payment_request_note,
      payment_method: f.payment_method,
      paid_at: f.paid_at,
      approval_note: f.approval_note,
    }))
    setFees(mapped)
    setLoading(false)
  }, [])

  useEffect(() => { loadFees() }, [loadFees])

  /* ─── Derived ────────────────────────────────────────────────────────────── */
  const filtered = useMemo(() => {
    return fees.filter(f => {
      const eff = f.status === 'pending' && f.due_date < today ? 'overdue' : f.status
      if (filterStatus  !== 'all' && eff !== filterStatus) return false
      if (filterRequest !== 'all' && f.payment_request_status !== filterRequest) return false
      if (filterBatch   !== 'all' && f.batch_id !== filterBatch) return false
      if (drillStudent && f.student_id !== drillStudent) return false
      const q = search.trim().toLowerCase()
      if (q && !f.student_name.toLowerCase().includes(q) && !f.student_code?.toLowerCase().includes(q)) return false
      return true
    })
  }, [fees, filterStatus, filterRequest, filterBatch, search, drillStudent, today])

  const stats = useMemo(() => ({
    total:     fees.reduce((s,f) => s + f.amount, 0),
    collected: fees.filter(f => f.status==='paid').reduce((s,f) => s+f.amount, 0),
    waived:    fees.filter(f => f.status==='waived').reduce((s,f) => s+f.amount, 0),
    pending:   fees.filter(f => f.status!=='paid'&&f.status!=='waived').reduce((s,f) => s+f.amount, 0),
    requests:  fees.filter(f => f.payment_request_status==='REQUESTED').length,
    overdue:   fees.filter(f => f.status==='pending' && f.due_date<today).length,
  }), [fees, today])

  const batchBreakdown = useMemo(() => {
    const map: Record<string,{name:string;paid:number;waived:number;pending:number;total:number}> = {}
    fees.forEach(f => {
      const key = f.batch_id ?? '__none__'
      const name = f.batch_name ?? 'No Batch'
      if (!map[key]) map[key] = { name, paid:0, waived:0, pending:0, total:0 }
      map[key].total += f.amount
      if (f.status==='paid')        map[key].paid   += f.amount
      else if (f.status==='waived') map[key].waived += f.amount
      else                          map[key].pending += f.amount
    })
    return Object.values(map).sort((a,b) => b.total - a.total)
  }, [fees])

  const overdueByBatch = useMemo(() => {
    const map: Record<string,{name:string;count:number;amount:number}> = {}
    fees.filter(f => f.status==='pending' && f.due_date<today).forEach(f => {
      const key = f.batch_id ?? '__none__'
      if (!map[key]) map[key] = { name: f.batch_name??'No Batch', count:0, amount:0 }
      map[key].count++
      map[key].amount += f.amount
    })
    return Object.values(map).sort((a,b) => b.amount - a.amount)
  }, [fees, today])

  /* ─── Multi-select helpers ─────────────────────────────────────────────── */
  const allSelected = filtered.length > 0 && selected.size === filtered.length
  const toggleRow   = (id:string) => setSelected(p => { const n=new Set(p); n.has(id)?n.delete(id):n.add(id); return n })
  const toggleAll   = () => allSelected ? setSelected(new Set()) : setSelected(new Set(filtered.map(f=>f.id)))
  const clearSel    = () => setSelected(new Set())

  /* ─── Bulk action ───────────────────────────────────────────────────────── */
  async function executeBulk(action: string) {
    setBulking(true)
    try {
      const res = await fetch('/api/admin/bulk-update-fees', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({
          ids: [...selected],
          action,
          payment_method: bulkMethod,
          approval_note: bulkNote || null,
        }),
      })
      const json = await res.json()
      if (!res.ok) showToast(json?.error ?? 'Bulk action failed','error')
      else {
        showToast(`✅ ${json.message}`)
        clearSel(); setBulkModal(null); setBulkNote(''); setBulkMethod('cash')
        loadFees()
      }
    } catch { showToast('Network error','error') }
    setBulking(false)
  }

  /* ─── Single action ─────────────────────────────────────────────────────── */
  async function handleAction() {
    if (!actionModal) return
    setActioning(true)
    const {fee,type} = actionModal
    try {
      const nowISO = new Date().toISOString()
      const body: Record<string,unknown> = { id: fee.id }
      if (type==='approve'||type==='mark_paid') {
        Object.assign(body, {
          status:'paid', payment_request_status:'APPROVED',
          paid_at: nowISO, payment_method: actionMethod,
          approval_note: actionNote||null,
        })
      } else if (type==='reject') {
        Object.assign(body, { payment_request_status:'REJECTED', approval_note:actionNote||null })
      } else if (type==='waive') {
        Object.assign(body, {
          status:'waived', payment_request_status:'APPROVED',
          paid_at: nowISO, approval_note: actionNote||null,
        })
      }
      const res = await fetch('/api/admin/update-fee-installment', {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body),
      })
      const json = await res.json()
      if (!res.ok) {
        showToast(json?.error ?? 'Action failed','error')
      } else {
        // Show receipt modal for paid actions
        if (type === 'approve' || type === 'mark_paid') {
          setReceiptData({
            student_name:   fee.student_name,
            student_code:   fee.student_code,
            batch_name:     fee.batch_name,
            installment_no: fee.installment_no,
            label:          fee.label,
            amount:         fee.amount,
            paid_at:        nowISO,
            payment_method: actionMethod,
            approval_note:  actionNote || null,
          })
        } else {
          showToast(type==='reject'?'❌ Request rejected':'✅ Done')
        }
        setActionModal(null); setActionNote(''); setActionMethod('cash'); loadFees()
      }
    } catch { showToast('Network error','error') }
    setActioning(false)
  }

  /* ─── Add single installment (with duplicate guard) ─────────────────────── */
  async function handleAddInstallment() {
    setAdding(true)
    setDupWarning(false)
    try {
      // Duplicate guard
      const dupRes = await fetch('/api/admin/check-duplicate-fee', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ student_id: addForm.student_id, installment_no: Number(addForm.installment_no) }),
      })
      const dupJson = await dupRes.json()
      if (dupJson.duplicate) {
        setDupWarning(true)
        setAdding(false)
        return
      }

      const res = await fetch('/api/admin/add-fee-installment', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({
          student_id:     addForm.student_id,
          label:          addForm.label,
          installment_no: Number(addForm.installment_no),
          due_date:       addForm.due_date,
          amount:         Number(addForm.amount),
          notes:          addForm.notes || null,
          status:         addForm.status,
        }),
      })
      const json = await res.json()
      if (!res.ok) showToast(json?.error ?? 'Failed to add installment','error')
      else {
        showToast('✅ Installment added successfully')
        setShowAddForm(false)
        setAddForm({ student_id:'', label:'', installment_no:'', due_date:'', amount:'', notes:'', status:'pending' })
        loadFees()
      }
    } catch { showToast('Network error','error') }
    setAdding(false)
  }

  /* ─── Batch generate ─────────────────────────────────────────────────────── */
  function onBatchSelect(batchId: string) {
    setBatchGenForm(p => ({...p, batch_id: batchId}))
    setOverrides({})
    const studs = allStudents.filter(s => s.batch_id === batchId)
    setBatchStudents(studs)
  }

  async function handleBatchGenerate() {
    setGenerating(true)
    try {
      const ovMap: Record<string,{amount?:number;due_date?:string}> = {}
      Object.entries(overrides).forEach(([sid, ov]) => {
        const entry: {amount?:number;due_date?:string} = {}
        if (ov.amount)   entry.amount   = Number(ov.amount)
        if (ov.due_date) entry.due_date = ov.due_date
        if (Object.keys(entry).length) ovMap[sid] = entry
      })
      const res = await fetch('/api/admin/generate-batch-fees', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({
          batch_id:       batchGenForm.batch_id,
          label:          batchGenForm.label,
          installment_no: Number(batchGenForm.installment_no),
          due_date:       batchGenForm.due_date,
          default_amount: Number(batchGenForm.default_amount),
          notes:          batchGenForm.notes || null,
          overrides:      ovMap,
        }),
      })
      const json = await res.json()
      if (!res.ok) showToast(json?.error ?? 'Generation failed','error')
      else {
        showToast(`✅ ${json.message}`)
        setShowBatchGen(false)
        setBatchGenForm({ batch_id:'', label:'', installment_no:'', due_date:'', default_amount:'', notes:'' })
        setBatchStudents([]); setOverrides({})
        loadFees()
      }
    } catch { showToast('Network error','error') }
    setGenerating(false)
  }

  /* ─── Export CSV ─────────────────────────────────────────────────────────── */
  function exportCSV() {
    const rows = [
      ['Student','Code','Batch','Installment #','Label','Due Date','Amount','Status','Request Status','Paid At','Payment Method','Notes'].join(','),
      ...filtered.map(f => [
        `"${f.student_name}"`,
        f.student_code ?? '',
        `"${f.batch_name ?? ''}"`,
        f.installment_no,
        `"${f.label ?? ''}"`,
        f.due_date,
        f.amount,
        f.status,
        f.payment_request_status,
        f.paid_at ?? '',
        f.payment_method ?? '',
        `"${f.approval_note ?? ''}"`,
      ].join(','))
    ].join('\n')
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
    a.download = `fees_${today}.csv`; a.click()
  }

  /* ─── Drill-down student info ─────────────────────────────────────────────── */
  const drillStudentName = drillStudent ? (fees.find(f=>f.student_id===drillStudent)?.student_name ?? '') : ''
  const drillStats = useMemo(() => {
    if (!drillStudent) return null
    const sf = fees.filter(f=>f.student_id===drillStudent)
    return {
      total:   sf.reduce((s,f)=>s+f.amount,0),
      paid:    sf.filter(f=>f.status==='paid').reduce((s,f)=>s+f.amount,0),
      waived:  sf.filter(f=>f.status==='waived').reduce((s,f)=>s+f.amount,0),
      due:     sf.filter(f=>f.status!=='paid'&&f.status!=='waived').reduce((s,f)=>s+f.amount,0),
      overdue: sf.filter(f=>f.status==='pending'&&f.due_date<today).length,
      count:   sf.length,
    }
  }, [drillStudent, fees, today])

  /* ─── Render ──────────────────────────────────────────────────────────────── */
  if (loading) {
    return (
      <div className="space-y-4 animate-pulse p-4">
        <div className="h-7 bg-gray-200 rounded w-48" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_,i)=><div key={i} className="h-20 bg-gray-200 rounded-xl" />)}
        </div>
        <div className="h-96 bg-gray-200 rounded-xl" />
      </div>
    )
  }

  const collectionRate = stats.total > 0 ? Math.round((stats.collected / stats.total) * 100) : 0

  return (
    <div className="space-y-5 max-w-full">

      {/* Receipt Modal */}
      {receiptData && (
        <ReceiptModal
          data={receiptData}
          onClose={() => { setReceiptData(null); showToast('✅ Fee marked as paid') }}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-xl shadow-lg text-sm font-medium
          ${toast.type==='success'?'bg-emerald-600 text-white':'bg-red-600 text-white'}`}>
          {toast.msg}
        </div>
      )}

      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Fee Management</h1>
          <p className="text-sm text-gray-500 mt-0.5">Installments · Approvals · Batch Generation</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <a href="/dashboard/admin/fees/concessions"
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 bg-white text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition">
            🎗 Concession Report
          </a>
          <a href="/dashboard/admin/fees/defaulters"
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-red-200 bg-red-50 text-red-700 text-sm font-medium rounded-lg hover:bg-red-100 transition">
            🚨 Defaulters
          </a>
          <button onClick={exportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 bg-white text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition">
            ⬇ Export CSV
          </button>
          <button onClick={() => { setShowAddForm(v=>!v); setShowBatchGen(false) }}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-blue-300 bg-blue-50 text-blue-700 text-sm font-medium rounded-lg hover:bg-blue-100 transition">
            + Add Installment
          </button>
          <button onClick={() => { setShowBatchGen(v=>!v); setShowAddForm(false) }}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition">
            ⚡ Generate Batch Fees
          </button>
        </div>
      </div>

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative" ref={tooltipRef}>
          <div
            onMouseEnter={() => setShowBatchTooltip(true)}
            onMouseLeave={() => setShowBatchTooltip(false)}
            className="bg-white border border-gray-200 rounded-xl p-4 cursor-default hover:border-blue-300 hover:shadow-sm transition group">
            <p className="text-xl font-bold tabular-nums text-gray-900">₹{stats.total.toLocaleString('en-IN')}</p>
            <div className="flex items-center gap-1 mt-0.5">
              <p className="text-xs text-gray-500">Total Fees</p>
              <span className="text-xs text-gray-300 group-hover:text-blue-400 transition">ⓘ</span>
            </div>
            <div className="mt-2 h-1 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${collectionRate}%` }} />
            </div>
            <p className="text-[10px] text-gray-400 mt-0.5">{collectionRate}% collected</p>
          </div>
          {showBatchTooltip && batchBreakdown.length > 0 && (
            <div className="absolute left-0 top-full mt-2 z-30 w-80 bg-white border border-gray-200 rounded-xl shadow-xl p-4 space-y-3">
              <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Batch-wise Breakdown</p>
              <div className="space-y-2.5">
                {batchBreakdown.map(b => (
                  <div key={b.name}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium text-gray-800 truncate max-w-[140px]">{b.name}</span>
                      <span className="text-xs font-bold text-gray-900 tabular-nums">₹{b.total.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex gap-1 h-1.5 rounded-full overflow-hidden bg-gray-100">
                      <div className="bg-emerald-500" style={{ width: `${b.total>0?Math.round(b.paid/b.total*100):0}%` }} />
                      <div className="bg-gray-300" style={{ width: `${b.total>0?Math.round(b.waived/b.total*100):0}%` }} />
                    </div>
                    <div className="flex gap-3 mt-1 text-[10px] text-gray-500">
                      <span className="text-emerald-600">Paid ₹{b.paid.toLocaleString('en-IN')}</span>
                      {b.waived>0 && <span className="text-gray-400">Waived ₹{b.waived.toLocaleString('en-IN')}</span>}
                      <span className="text-red-500 ml-auto">Due ₹{b.pending.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-gray-400 pt-1 border-t border-gray-100">Hover off to close</p>
            </div>
          )}
        </div>

        <StatCard label="Collected (Cash)"  value={`₹${stats.collected.toLocaleString('en-IN')}`} color="text-emerald-700" bg="bg-emerald-50" />
        <StatCard label="Waived / Exempted" value={`₹${stats.waived.toLocaleString('en-IN')}`}   color="text-gray-600"   bg="bg-gray-50" />
        <StatCard label="Pending"           value={`₹${stats.pending.toLocaleString('en-IN')}`}   color="text-amber-700"  bg="bg-amber-50" />
        <StatCard label="Overdue"           value={stats.overdue}                                  color="text-red-700"    bg="bg-red-50"    alert={stats.overdue>0} />
        <StatCard label="Awaiting Approval" value={stats.requests}                                 color="text-blue-700"   bg="bg-blue-50"   alert={stats.requests>0} />
      </div>

      {/* ── Pending requests banner ── */}
      {stats.requests > 0 && (
        <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-xl px-5 py-3">
          <span className="text-lg">🔔</span>
          <p className="text-sm font-medium text-blue-800">
            {stats.requests} payment request{stats.requests>1?'s':''} waiting for your approval
          </p>
          <button onClick={() => { setFilterRequest('REQUESTED'); setFilterStatus('all') }}
            className="ml-auto text-xs font-semibold text-blue-700 border border-blue-300 px-3 py-1.5 rounded-lg hover:bg-blue-100 transition">
            Review Now →
          </button>
        </div>
      )}

      {/* ── Overdue by batch insights ── */}
      {overdueByBatch.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-red-800">⚠️ Overdue Fees by Batch</p>
            <button
              onClick={() => { setFilterStatus('overdue'); setFilterBatch('all') }}
              className="text-xs font-semibold text-red-700 border border-red-300 px-3 py-1.5 rounded-lg hover:bg-red-100 transition">
              View All Overdue →
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {overdueByBatch.map(b => (
              <button
                key={b.name}
                onClick={() => {
                  const batch = batches.find(bt => bt.name === b.name)
                  if (batch) { setFilterBatch(batch.id); setFilterStatus('overdue') }
                }}
                className="text-xs bg-white border border-red-200 text-red-700 px-3 py-1.5 rounded-lg hover:bg-red-100 transition font-medium">
                {b.name}: {b.count} overdue · ₹{b.amount.toLocaleString('en-IN')}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Drill-down banner ── */}
      {drillStudent && drillStats && (
        <div className="flex items-center gap-4 bg-purple-50 border border-purple-200 rounded-xl px-5 py-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-base">👤</span>
            <span className="text-sm font-semibold text-purple-900">{drillStudentName}</span>
            <span className="text-xs text-purple-600">— {drillStats.count} installment{drillStats.count!==1?'s':''}</span>
          </div>
          <div className="flex gap-4 text-xs text-purple-700">
            <span>Total: <strong>₹{drillStats.total.toLocaleString('en-IN')}</strong></span>
            <span>Paid: <strong className="text-emerald-700">₹{drillStats.paid.toLocaleString('en-IN')}</strong></span>
            {drillStats.waived>0 && <span>Waived: <strong className="text-gray-500">₹{drillStats.waived.toLocaleString('en-IN')}</strong></span>}
            <span>Due: <strong className="text-red-600">₹{drillStats.due.toLocaleString('en-IN')}</strong></span>
            {drillStats.overdue>0 && <span className="text-red-600 font-semibold">{drillStats.overdue} overdue</span>}
          </div>
          <button onClick={() => setDrillStudent(null)}
            className="ml-auto text-xs text-purple-600 border border-purple-200 px-3 py-1.5 rounded-lg hover:bg-purple-100">
            ✕ Clear filter
          </button>
        </div>
      )}

      {/* ── Add Single Installment Form ── */}
      {showAddForm && (
        <div className="bg-white border border-blue-200 rounded-2xl p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-gray-900">➕ Add Installment</h2>
            <button onClick={() => { setShowAddForm(false); setDupWarning(false) }} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
          </div>

          {dupWarning && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl px-4 py-3 text-sm text-amber-800">
              ⚠️ <strong>Duplicate detected!</strong> This student already has an installment #{addForm.installment_no}. Please use a different installment number or check existing records.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-gray-600 mb-1">Student *</label>
              <select value={addForm.student_id} onChange={e=>{ setAddForm(p=>({...p,student_id:e.target.value})); setDupWarning(false) }}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">Select student…</option>
                {batches.map(b => (
                  <optgroup key={b.id} label={b.name}>
                    {allStudents.filter(s=>s.batch_id===b.id).map(s=>(
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </optgroup>
                ))}
                {allStudents.filter(s=>!s.batch_id).map(s=>(
                  <option key={s.id} value={s.id}>{s.name} (no batch)</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Installment # *</label>
              <input type="number" min="1" value={addForm.installment_no}
                onChange={e=>{ setAddForm(p=>({...p,installment_no:e.target.value})); setDupWarning(false) }}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <FormField label="Label *" placeholder="e.g. Quarterly Fee — Q1"
              value={addForm.label} onChange={v=>setAddForm(p=>({...p,label:v}))} />
            <FormField label="Due Date *" type="date"
              value={addForm.due_date} onChange={v=>setAddForm(p=>({...p,due_date:v}))} />
            <FormField label="Amount (₹) *" type="number" min="0"
              value={addForm.amount} onChange={v=>setAddForm(p=>({...p,amount:v}))} />
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Status</label>
              <select value={addForm.status} onChange={e=>setAddForm(p=>({...p,status:e.target.value}))}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="pending">Pending</option>
                <option value="paid">Paid (already collected)</option>
                <option value="waived">Waived</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <FormField label="Internal Note (optional)" placeholder="Scholarship adjustment, special case…"
                value={addForm.notes} onChange={v=>setAddForm(p=>({...p,notes:v}))} />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-1">
            <button onClick={() => { setShowAddForm(false); setDupWarning(false) }}
              className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">Cancel</button>
            <button onClick={handleAddInstallment} disabled={adding
              || !addForm.student_id || !addForm.label || !addForm.due_date
              || !addForm.installment_no || !addForm.amount}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 transition">
              {adding ? 'Checking…' : 'Add Installment'}
            </button>
          </div>
        </div>
      )}

      {/* ── Batch Generate Form ── */}
      {showBatchGen && (
        <div className="bg-white border border-blue-200 rounded-2xl p-5 space-y-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-gray-900">⚡ Generate Batch Fees</h2>
            <button onClick={() => { setShowBatchGen(false); setBatchStudents([]); setOverrides({}) }}
              className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Batch *</label>
              <select value={batchGenForm.batch_id} onChange={e=>onBatchSelect(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">Select batch…</option>
                {batches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <FormField label="Label *" placeholder="e.g. Term 1 Fee"
              value={batchGenForm.label} onChange={v=>setBatchGenForm(p=>({...p,label:v}))} />
            <FormField label="Installment # *" type="number" min="1"
              value={batchGenForm.installment_no} onChange={v=>setBatchGenForm(p=>({...p,installment_no:v}))} />
            <FormField label="Default Due Date *" type="date"
              value={batchGenForm.due_date} onChange={v=>setBatchGenForm(p=>({...p,due_date:v}))} />
            <FormField label="Default Amount (₹) *" type="number" min="0"
              value={batchGenForm.default_amount} onChange={v=>setBatchGenForm(p=>({...p,default_amount:v}))} />
            <FormField label="Internal Note (optional)"
              value={batchGenForm.notes} onChange={v=>setBatchGenForm(p=>({...p,notes:v}))} />
          </div>

          {batchStudents.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-semibold text-gray-800">
                  {batchStudents.length} students — override individual amounts or due dates if needed
                </p>
                <button onClick={() => setOverrides({})}
                  className="text-xs text-gray-500 hover:underline">Clear overrides</button>
              </div>
              <div className="border border-gray-200 rounded-xl overflow-hidden max-h-72 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">Student</th>
                      <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">Override Amount (₹)</th>
                      <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">Override Due Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {batchStudents.map(s => (
                      <tr key={s.id} className="hover:bg-gray-50">
                        <td className="px-4 py-2 text-gray-800">{s.name}</td>
                        <td className="px-4 py-2">
                          <input type="number" min="0"
                            placeholder={batchGenForm.default_amount || 'default'}
                            value={overrides[s.id]?.amount ?? ''}
                            onChange={e => setOverrides(p => ({...p, [s.id]: {...(p[s.id]??{due_date:''}), amount: e.target.value}}))}
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                        </td>
                        <td className="px-4 py-2">
                          <input type="date"
                            value={overrides[s.id]?.due_date ?? ''}
                            onChange={e => setOverrides(p => ({...p, [s.id]: {...(p[s.id]??{amount:''}), due_date: e.target.value}}))}
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-gray-400 mt-1.5">Leave blank to use default values above.</p>
            </div>
          )}

          {batchStudents.length === 0 && batchGenForm.batch_id && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-700">
              ⚠️ No active students found in this batch.
            </div>
          )}

          <div className="flex justify-end gap-3 pt-1">
            <button onClick={() => { setShowBatchGen(false); setBatchStudents([]); setOverrides({}) }}
              className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">Cancel</button>
            <button onClick={handleBatchGenerate}
              disabled={generating || !batchGenForm.batch_id || !batchGenForm.label
                || !batchGenForm.installment_no || !batchGenForm.due_date || !batchGenForm.default_amount
                || batchStudents.length === 0}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 transition">
              {generating ? 'Generating…' : `Generate for ${batchStudents.length} student${batchStudents.length!==1?'s':''}`}
            </button>
          </div>
        </div>
      )}

      {/* ── Filters ── */}
      <div className="flex gap-3 flex-wrap items-center">
        <input type="text" placeholder="Search student…" value={search}
          onChange={e=>setSearch(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-52" />
        <select value={filterStatus} onChange={e=>setFilterStatus(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="overdue">Overdue</option>
          <option value="paid">Paid</option>
          <option value="waived">Waived</option>
        </select>
        <select value={filterRequest} onChange={e=>setFilterRequest(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="all">All Requests</option>
          <option value="REQUESTED">Awaiting Approval</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="NONE">No Request</option>
        </select>
        <select value={filterBatch} onChange={e=>setFilterBatch(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="all">All Batches</option>
          {batches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        {(filterStatus!=='all'||filterRequest!=='all'||filterBatch!=='all'||search||drillStudent) && (
          <button onClick={() => { setFilterStatus('all'); setFilterRequest('all'); setFilterBatch('all'); setSearch(''); setDrillStudent(null) }}
            className="text-sm text-gray-500 hover:text-gray-700 underline">Clear all</button>
        )}
        <span className="text-sm text-gray-400 ml-auto">{filtered.length} record{filtered.length!==1?'s':''}</span>
      </div>

      {/* ── Bulk action bar ── */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 px-4 py-3 bg-blue-50 border border-blue-200 rounded-xl flex-wrap">
          <span className="text-sm font-semibold text-blue-700">{selected.size} selected</span>
          <div className="flex gap-2 flex-wrap">
            <button onClick={() => { setBulkModal('mark_paid'); setBulkMethod('cash'); setBulkNote('') }}
              className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg hover:bg-emerald-100 transition">
              ✅ Bulk Mark Paid
            </button>
            <button onClick={() => { setBulkModal('reject'); setBulkNote('') }}
              className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-100 transition">
              ❌ Bulk Reject
            </button>
            <button onClick={() => { setBulkModal('waive'); setBulkNote('') }}
              className="text-xs font-semibold text-gray-700 bg-gray-100 border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-200 transition">
              🎗 Waive (Exempt)
            </button>
          </div>
          <button onClick={clearSel} className="ml-auto text-sm text-gray-500 hover:text-gray-700">✕ Clear</button>
        </div>
      )}

      {/* ── Table ── */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-left">
                <th className="px-4 py-3">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll}
                    className="rounded border-gray-300 text-blue-600" />
                </th>
                <th className="px-4 py-3 font-semibold text-gray-700">Student</th>
                <th className="px-4 py-3 font-semibold text-gray-700">Installment</th>
                <th className="px-4 py-3 font-semibold text-gray-700">Due Date</th>
                <th className="px-4 py-3 font-semibold text-gray-700 text-right">Amount</th>
                <th className="px-4 py-3 font-semibold text-gray-700 text-center">Status</th>
                <th className="px-4 py-3 font-semibold text-gray-700 text-center">Request</th>
                <th className="px-4 py-3 font-semibold text-gray-700 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-16 text-center">
                  <div className="flex flex-col items-center gap-2 text-gray-400">
                    <span className="text-3xl">💳</span>
                    <p className="text-sm font-medium text-gray-500">No records found</p>
                    {fees.length === 0 && <p className="text-xs text-gray-400">Use "Generate Batch Fees" or "Add Installment" to get started.</p>}
                  </div>
                </td></tr>
              )}
              {filtered.map(fee => {
                const eff = fee.status==='pending' && fee.due_date<today ? 'overdue' : fee.status
                const req = fee.payment_request_status ?? 'NONE'
                const isSel = selected.has(fee.id)
                return (
                  <tr key={fee.id} className={`hover:bg-gray-50 transition ${isSel?'bg-blue-50':''}`}>
                    <td className="px-4 py-3">
                      <input type="checkbox" checked={isSel} onChange={()=>toggleRow(fee.id)}
                        className="rounded border-gray-300 text-blue-600" />
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => setDrillStudent(drillStudent===fee.student_id?null:fee.student_id)}
                        className="text-left hover:underline">
                        <div className="font-medium text-gray-900">{fee.student_name}</div>
                        <div className="text-xs text-gray-400">
                          {fee.batch_name}{fee.student_code?` · ${fee.student_code}`:''}
                        </div>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-gray-900">#{fee.installment_no}{fee.label?` — ${fee.label}`:''}</div>
                    </td>
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                      {new Date(fee.due_date).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}
                      {fee.paid_at && (
                        <div className="text-xs text-emerald-600">
                          Paid: {new Date(fee.paid_at).toLocaleDateString('en-IN')}
                          {fee.payment_method && <span className="ml-1 text-gray-400">
                            ({PAYMENT_METHOD_LABELS[fee.payment_method]??fee.payment_method})
                          </span>}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900 tabular-nums">
                      ₹{fee.amount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full border capitalize
                        ${STATUS_COLORS[eff]??'bg-gray-100 text-gray-600 border-gray-200'}`}>
                        {eff === 'waived' ? '🎗 Waived' : eff}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full border
                        ${REQ_COLORS[req]??'bg-gray-100 text-gray-500 border-gray-200'}`}>
                        {req==='NONE'?'—':req.charAt(0)+req.slice(1).toLowerCase()}
                      </span>
                      {fee.payment_request_note && (
                        <div className="text-xs text-gray-400 mt-1 max-w-[140px] truncate" title={fee.payment_request_note}>
                          "{fee.payment_request_note}"
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1.5 flex-wrap">
                        {req==='REQUESTED' && (
                          <>
                            <button onClick={()=>{setActionModal({fee,type:'approve'});setActionNote('');setActionMethod('cash')}}
                              className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg hover:bg-emerald-100 transition">
                              ✅ Approve
                            </button>
                            <button onClick={()=>{setActionModal({fee,type:'reject'});setActionNote('')}}
                              className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-2.5 py-1.5 rounded-lg hover:bg-red-100 transition">
                              ✕ Reject
                            </button>
                          </>
                        )}
                        {fee.status!=='paid'&&fee.status!=='waived'&&req!=='REQUESTED' && (
                          <button onClick={()=>{setActionModal({fee,type:'mark_paid'});setActionNote('');setActionMethod('cash')}}
                            className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1.5 rounded-lg hover:bg-blue-100 transition">
                            Mark Paid
                          </button>
                        )}
                        {fee.status!=='paid'&&fee.status!=='waived' && (
                          <button
                            onClick={()=>{setActionModal({fee,type:'waive'});setActionNote('')}}
                            className="text-xs font-semibold text-gray-600 bg-gray-100 border border-gray-200 px-2.5 py-1.5 rounded-lg hover:bg-gray-200 transition">
                            Waive
                          </button>
                        )}
                        {/* Receipt button for paid rows */}
                        {fee.status==='paid' && (
                          <button
                            onClick={() => setReceiptData({
                              student_name:   fee.student_name,
                              student_code:   fee.student_code,
                              batch_name:     fee.batch_name,
                              installment_no: fee.installment_no,
                              label:          fee.label,
                              amount:         fee.amount,
                              paid_at:        fee.paid_at,
                              payment_method: fee.payment_method,
                              approval_note:  fee.approval_note,
                            })}
                            className="text-xs font-semibold text-gray-600 bg-gray-50 border border-gray-200 px-2.5 py-1.5 rounded-lg hover:bg-gray-100 transition">
                            🧾 Receipt
                          </button>
                        )}
                        {fee.status==='waived' && fee.approval_note && (
                          <span className="text-xs text-gray-400 max-w-[80px] truncate" title={fee.approval_note}>
                            {fee.approval_note}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Single Action Modal ── */}
      {actionModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
            <h2 className="text-lg font-bold text-gray-900">
              {actionModal.type==='approve'?'✅ Approve Payment'
               :actionModal.type==='reject'?'❌ Reject Request'
               :actionModal.type==='waive'?'🎗 Waive / Exempt Fee'
               :'💰 Mark as Paid'}
            </h2>

            {actionModal.type==='waive' && (
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs text-gray-600">
                <strong>What is Waiving?</strong> The student is <em>exempted</em> from paying this installment (e.g. scholarship). No payment is collected — appears separately from cash in stats.
              </div>
            )}

            <div className="bg-gray-50 rounded-xl p-4 text-sm space-y-1">
              <p><span className="text-gray-500">Student:</span> <strong>{actionModal.fee.student_name}</strong></p>
              <p><span className="text-gray-500">Installment:</span> #{actionModal.fee.installment_no}{actionModal.fee.label?` — ${actionModal.fee.label}`:''}</p>
              <p><span className="text-gray-500">Amount:</span> <strong>₹{actionModal.fee.amount.toLocaleString('en-IN')}</strong></p>
              {actionModal.fee.payment_request_note && (
                <p><span className="text-gray-500">Student Note:</span> "{actionModal.fee.payment_request_note}"</p>
              )}
            </div>
            {(actionModal.type==='approve'||actionModal.type==='mark_paid') && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Payment Method</label>
                <select value={actionMethod} onChange={e=>setActionMethod(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  {PAYMENT_METHODS.map(m=><option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                {actionModal.type==='reject'?'Reason for rejection *'
                 :actionModal.type==='waive'?'Reason for waiving'
                 :'Note (optional)'}
              </label>
              <textarea value={actionNote} onChange={e=>setActionNote(e.target.value)} rows={3}
                placeholder={
                  actionModal.type==='reject'?'Why is this request being rejected?'
                  :actionModal.type==='waive'?'e.g. Merit scholarship, Fee concession approved by management'
                  :'Receipt number, payment reference…'
                }
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
            </div>
            <div className="flex gap-3 justify-end">
              <button onClick={()=>{setActionModal(null);setActionNote('')}}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition">Cancel</button>
              <button onClick={handleAction} disabled={actioning}
                className={`px-5 py-2 text-sm font-semibold text-white rounded-lg transition disabled:opacity-60
                  ${actionModal.type==='reject'?'bg-red-600 hover:bg-red-700':'bg-emerald-600 hover:bg-emerald-700'}`}>
                {actioning?'Processing…'
                  :actionModal.type==='approve'?'Approve & Mark Paid'
                  :actionModal.type==='reject'?'Reject Request'
                  :actionModal.type==='waive'?'Confirm Waive'
                  :'Confirm Mark Paid'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Bulk Action Modal ── */}
      {bulkModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
            <h2 className="text-lg font-bold text-gray-900">
              {bulkModal==='mark_paid'?`✅ Mark ${selected.size} as Paid`
               :bulkModal==='reject'?`❌ Reject ${selected.size} Request${selected.size>1?'s':''}`
               :`🎗 Waive ${selected.size} Installment${selected.size>1?'s':''}`}
            </h2>
            {bulkModal==='waive' && (
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs text-gray-600">
                These students will be <strong>exempted</strong> from paying the selected installments. No payment is collected.
              </div>
            )}
            <p className="text-sm text-gray-500">
              This will update <strong>{selected.size}</strong> selected installment{selected.size>1?'s':''}.
            </p>
            {bulkModal==='mark_paid' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Payment Method</label>
                <select value={bulkMethod} onChange={e=>setBulkMethod(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  {PAYMENT_METHODS.map(m=><option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                {bulkModal==='waive'?'Reason (e.g. scholarship batch)':'Note (optional)'}
              </label>
              <textarea value={bulkNote} onChange={e=>setBulkNote(e.target.value)} rows={2}
                placeholder={bulkModal==='waive'?'Merit scholarship, management concession…':'Batch payment note…'}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
            </div>
            <div className="flex gap-3 justify-end">
              <button onClick={()=>setBulkModal(null)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg">Cancel</button>
              <button onClick={()=>executeBulk(bulkModal)} disabled={bulking}
                className={`px-5 py-2 text-sm font-semibold text-white rounded-lg transition disabled:opacity-60
                  ${bulkModal==='reject'?'bg-red-600 hover:bg-red-700':'bg-emerald-600 hover:bg-emerald-700'}`}>
                {bulking?'Processing…':'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ─── Helpers ────────────────────────────────────────────────────────────────── */
function StatCard({ label, value, color, bg, alert=false }:
  { label:string; value:string|number; color:string; bg:string; alert?:boolean }) {
  return (
    <div className={`${bg} border border-gray-200 rounded-xl p-4 relative`}>
      {alert && <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-red-500 animate-pulse" />}
      <p className={`text-xl font-bold tabular-nums ${color}`}>{value}</p>
      <p className="text-xs text-gray-500 mt-0.5">{label}</p>
    </div>
  )
}

function FormField({ label, value, onChange, type='text', placeholder='', min }:
  { label:string; value:string; onChange:(v:string)=>void; type?:string; placeholder?:string; min?:string }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-600 mb-1">{label}</label>
      <input type={type} min={min} placeholder={placeholder} value={value}
        onChange={e=>onChange(e.target.value)}
        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
    </div>
  )
}
