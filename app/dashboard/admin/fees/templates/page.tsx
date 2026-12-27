// app/dashboard/admin/fees/templates/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import Link from 'next/link'

const supabase = createClient()

type FeeTemplate = {
  id: string
  name: string
  description: string | null
  batch_id: string | null
  batch_name: string | null
  installments: TemplateInstallment[]
  created_at: string
}

type TemplateInstallment = {
  installment_no: number
  label: string
  amount: number
  due_offset_days: number // days from today when applied
}

type Batch = { id: string; name: string }

// Note: fee_templates and fee_template_installments tables need to be created.
// SQL is shown in the info banner on this page for the admin to run once.
export default function FeeTemplatesPage() {
  const { config } = useGlobalConfig()
  const [templates, setTemplates]   = useState<FeeTemplate[]>([])
  const [batches, setBatches]       = useState<Batch[]>([])
  const [loading, setLoading]       = useState(true)
  const [tableReady, setTableReady] = useState(true)

  /* ── Create form state ── */
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({
    name: '', description: '', batch_id: '',
  })
  const [installmentRows, setInstallmentRows] = useState<TemplateInstallment[]>([
    { installment_no: 1, label: '', amount: 0, due_offset_days: 0 },
  ])
  const [saving, setSaving]         = useState(false)
  const [applyingId, setApplyingId] = useState<string | null>(null)

  /* ── Toast ── */
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null)
  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3500)
  }

  const loadTemplates = useCallback(async () => {
    setLoading(true)
    const [{ data: batchData }, { data: tplData, error }] = await Promise.all([
      supabase.from('batches').select('id, name').order('name'),
      supabase
        .from('fee_templates')
        .select(`id, name, description, batch_id, created_at,
          batches(name),
          fee_template_installments(installment_no, label, amount, due_offset_days)`)
        .order('created_at', { ascending: false }),
    ])

    if (error) {
      // Table may not exist yet
      if (error.code === '42P01') { setTableReady(false); setLoading(false); return }
      console.error(error)
    }

    setBatches(batchData ?? [])
    setTemplates(
      (tplData ?? []).map((t: any) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        batch_id: t.batch_id,
        batch_name: t.batches?.name ?? null,
        installments: (t.fee_template_installments ?? []).sort((a: any, b: any) => a.installment_no - b.installment_no),
        created_at: t.created_at,
      }))
    )
    setLoading(false)
  }, [])

  useEffect(() => { loadTemplates() }, [loadTemplates])

  async function handleSave() {
    if (!form.name || installmentRows.length === 0) return
    setSaving(true)
    try {
      // Insert template
      const { data: tpl, error: tplErr } = await supabase
        .from('fee_templates')
        .insert({ name: form.name, description: form.description || null, batch_id: form.batch_id || null, tenant_id: config?.id })
        .select('id')
        .single()

      if (tplErr || !tpl) {
        showToast(tplErr?.message ?? 'Failed to save template', 'error')
        setSaving(false)
        return
      }

      // Insert installment rows
      const { error: rowErr } = await supabase
        .from('fee_template_installments')
        .insert(installmentRows.map(r => ({ ...r, template_id: tpl.id, tenant_id: config?.id })))

      if (rowErr) {
        showToast(rowErr.message, 'error')
      } else {
        showToast('✅ Template saved!')
        setShowCreate(false)
        setForm({ name: '', description: '', batch_id: '' })
        setInstallmentRows([{ installment_no: 1, label: '', amount: 0, due_offset_days: 0 }])
        loadTemplates()
      }
    } catch { showToast('Network error', 'error') }
    setSaving(false)
  }

  async function handleApply(tpl: FeeTemplate) {
    if (!tpl.batch_id) {
      showToast('This template has no batch assigned. Edit it to assign a batch first.', 'error')
      return
    }
    setApplyingId(tpl.id)
    try {
      const res = await fetch('/api/admin/apply-fee-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template_id: tpl.id }),
      })
      const json = await res.json()
      if (!res.ok) showToast(json?.error ?? 'Apply failed', 'error')
      else showToast(`✅ ${json.message}`)
    } catch { showToast('Network error', 'error') }
    setApplyingId(null)
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this template? This will NOT affect already-generated installments.')) return
    const { error } = await supabase.from('fee_templates').delete().eq('id', id)
    if (error) showToast(error.message, 'error')
    else { showToast('Template deleted'); loadTemplates() }
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse p-4">
        <div className="h-7 bg-gray-200 rounded w-48" />
        {[...Array(3)].map((_, i) => <div key={i} className="h-24 bg-gray-200 rounded-xl" />)}
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-full">

      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-xl shadow-lg text-sm font-medium
          ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/admin/fees" className="text-sm text-gray-400 hover:text-gray-600">← Fees</Link>
            <span className="text-gray-300">/</span>
            <h1 className="text-xl font-bold text-gray-900">📄 Fee Templates</h1>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">Save fee structures and apply them to batches in one click</p>
        </div>
        <button
          onClick={() => setShowCreate(v => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition">
          + New Template
        </button>
      </div>

      {/* DB not ready warning */}
      {!tableReady && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-5 space-y-3">
          <p className="text-sm font-semibold text-amber-800">⚠️ Database tables not set up yet</p>
          <p className="text-xs text-amber-700">Run this SQL once in your Supabase SQL editor to enable Fee Templates:</p>
          <pre className="bg-amber-100 rounded-lg p-3 text-xs text-amber-900 overflow-x-auto">{`create table fee_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  batch_id uuid references batches(id) on delete set null,
  created_at timestamptz default now()
);

create table fee_template_installments (
  id uuid primary key default gen_random_uuid(),
  template_id uuid references fee_templates(id) on delete cascade,
  installment_no int not null,
  label text not null,
  amount numeric not null,
  due_offset_days int not null default 0
);

alter table fee_templates enable row level security;
alter table fee_template_installments enable row level security;
create policy "Admin full access" on fee_templates for all using (true);
create policy "Admin full access" on fee_template_installments for all using (true);`}</pre>
        </div>
      )}

      {/* Create form */}
      {showCreate && tableReady && (
        <div className="bg-white border border-blue-200 rounded-2xl p-5 space-y-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-gray-900">New Fee Template</h2>
            <button onClick={() => setShowCreate(false)} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-600 mb-1">Template Name *</label>
              <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Annual Fee Structure 2026"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Default Batch (optional)</label>
              <select value={form.batch_id} onChange={e => setForm(p => ({ ...p, batch_id: e.target.value }))}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">No default batch</option>
                {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-gray-600 mb-1">Description (optional)</label>
              <input value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                placeholder="What is this template for?"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>

          {/* Installment rows */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold text-gray-800">Installments</p>
              <button
                onClick={() => setInstallmentRows(p => [...p, {
                  installment_no: p.length + 1, label: '', amount: 0, due_offset_days: 30 * p.length
                }])}
                className="text-xs text-blue-700 border border-blue-200 px-2.5 py-1 rounded-lg hover:bg-blue-50">
                + Add Row
              </button>
            </div>
            <div className="border border-gray-200 rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="px-3 py-2 text-xs font-semibold text-gray-600 text-left">#</th>
                    <th className="px-3 py-2 text-xs font-semibold text-gray-600 text-left">Label</th>
                    <th className="px-3 py-2 text-xs font-semibold text-gray-600 text-left">Amount (₹)</th>
                    <th className="px-3 py-2 text-xs font-semibold text-gray-600 text-left">Due offset (days from today when applied)</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {installmentRows.map((row, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 text-gray-500">{row.installment_no}</td>
                      <td className="px-3 py-2">
                        <input value={row.label}
                          onChange={e => setInstallmentRows(p => p.map((r, j) => j === i ? { ...r, label: e.target.value } : r))}
                          placeholder="Term 1 Fee"
                          className="w-full border border-gray-200 rounded px-2 py-1 text-sm" />
                      </td>
                      <td className="px-3 py-2">
                        <input type="number" min="0" value={row.amount}
                          onChange={e => setInstallmentRows(p => p.map((r, j) => j === i ? { ...r, amount: Number(e.target.value) } : r))}
                          className="w-24 border border-gray-200 rounded px-2 py-1 text-sm" />
                      </td>
                      <td className="px-3 py-2">
                        <input type="number" value={row.due_offset_days}
                          onChange={e => setInstallmentRows(p => p.map((r, j) => j === i ? { ...r, due_offset_days: Number(e.target.value) } : r))}
                          className="w-24 border border-gray-200 rounded px-2 py-1 text-sm" />
                      </td>
                      <td className="px-3 py-2">
                        {installmentRows.length > 1 && (
                          <button
                            onClick={() => setInstallmentRows(p => p.filter((_, j) => j !== i).map((r, j) => ({ ...r, installment_no: j + 1 })))}
                            className="text-red-500 hover:text-red-700 text-xs">✕</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-gray-400 mt-1.5">
              "Due offset" = how many days from today each installment will be due when you apply this template to a batch.
            </p>
          </div>

          <div className="flex justify-end gap-3">
            <button onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">Cancel</button>
            <button onClick={handleSave} disabled={saving || !form.name || installmentRows.some(r => !r.label || !r.amount)}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 transition">
              {saving ? 'Saving…' : 'Save Template'}
            </button>
          </div>
        </div>
      )}

      {/* Templates list */}
      {tableReady && templates.length === 0 && !showCreate && (
        <div className="bg-white border border-gray-200 rounded-xl px-6 py-16 text-center">
          <p className="text-3xl mb-2">📄</p>
          <p className="text-sm font-medium text-gray-600">No templates yet.</p>
          <p className="text-xs text-gray-400 mt-1">Create a template to quickly generate recurring fee structures.</p>
        </div>
      )}

      {tableReady && templates.map(tpl => (
        <div key={tpl.id} className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 hover:border-blue-200 transition">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-bold text-gray-900">{tpl.name}</p>
              {tpl.description && <p className="text-xs text-gray-500 mt-0.5">{tpl.description}</p>}
              <div className="flex gap-2 mt-1.5 flex-wrap">
                {tpl.batch_name && (
                  <span className="text-xs bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full">
                    {tpl.batch_name}
                  </span>
                )}
                <span className="text-xs text-gray-400">
                  {tpl.installments.length} installment{tpl.installments.length !== 1 ? 's' : ''} · ₹{tpl.installments.reduce((s, r) => s + r.amount, 0).toLocaleString('en-IN')} total
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleApply(tpl)}
                disabled={applyingId === tpl.id || !tpl.batch_id}
                title={!tpl.batch_id ? 'Assign a batch to this template first' : 'Generate installments for the assigned batch'}
                className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg hover:bg-emerald-100 transition disabled:opacity-50">
                {applyingId === tpl.id ? 'Applying…' : '⚡ Apply to Batch'}
              </button>
              <button
                onClick={() => handleDelete(tpl.id)}
                className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-100 transition">
                Delete
              </button>
            </div>
          </div>
          {/* Installment preview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {tpl.installments.map(ins => (
              <div key={ins.installment_no}
                className="flex items-center justify-between bg-gray-50 border border-gray-100 rounded-lg px-3 py-2">
                <span className="text-xs text-gray-700">
                  <strong>#{ins.installment_no}</strong> {ins.label}
                </span>
                <div className="text-right">
                  <span className="text-xs font-semibold text-gray-900">₹{ins.amount.toLocaleString('en-IN')}</span>
                  <span className="text-[10px] text-gray-400 block">+{ins.due_offset_days}d</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
