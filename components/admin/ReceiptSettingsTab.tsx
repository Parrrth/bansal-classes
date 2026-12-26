// components/admin/ReceiptSettingsTab.tsx
'use client'

import { useMemo, useState } from 'react'
import { parseReceiptSettings, receiptHtml, receiptNumber, type ReceiptInstitute, type ReceiptSettings } from '@/lib/receipt'

const INPUT = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white'

const TEXT_FIELDS: { key: 'title' | 'prefix' | 'signatory_label'; label: string }[] = [
  { key: 'title',           label: 'Heading' },
  { key: 'prefix',          label: 'Receipt number prefix' },
  { key: 'signatory_label', label: 'Signature label' },
]
const LONG_FIELDS: { key: 'header_note' | 'terms' | 'footer_text'; label: string; placeholder: string }[] = [
  { key: 'header_note', label: 'Line under the address', placeholder: 'e.g. GSTIN or registration number' },
  { key: 'terms',       label: 'Terms',                  placeholder: 'e.g. Fees once paid are not refundable.' },
  { key: 'footer_text', label: 'Footer message',         placeholder: 'e.g. Thank you for your payment.' },
]
const TOGGLES: { key: 'show_logo' | 'show_contact' | 'show_balance' | 'show_signature'; label: string }[] = [
  { key: 'show_logo',      label: 'Show logo' },
  { key: 'show_contact',   label: 'Show address, phone and email' },
  { key: 'show_balance',   label: 'Show balance due' },
  { key: 'show_signature', label: 'Show signature line' },
]

export default function ReceiptSettingsTab({ initial, institute, onSaved }: {
  initial: unknown
  institute: ReceiptInstitute
  onSaved: (settings: ReceiptSettings) => void
}) {
  const [form, setForm]     = useState<ReceiptSettings>(() => parseReceiptSettings(initial))
  const [saving, setSaving] = useState(false)
  const [msg, setMsg]       = useState<{ ok: boolean; text: string } | null>(null)

  function set<K extends keyof ReceiptSettings>(key: K, value: ReceiptSettings[K]) {
    setForm(prev => ({ ...prev, [key]: value }))
    setMsg(null)
  }

  const preview = useMemo(() => {
    const settings = parseReceiptSettings(form)
    return receiptHtml({
      settings,
      institute,
      receipt: {
        receipt_no: receiptNumber(settings.prefix, { id: 'sample', installment_no: 1, paid_at: null }, 'STU001'),
        status: 'paid', date: new Date().toISOString(),
        student_name: 'Sample Student', student_code: 'STU001', batch_name: 'Sample Batch',
        installment_no: 1, label: 'Term 1 Fee', amount: 10000, discount: 1000, net: 9000,
        payment_method: 'upi', note: null, total: 18000, settled: 9000, balance: 9000,
      },
    })
  }, [form, institute])

  async function save() {
    setSaving(true)
    setMsg(null)
    try {
      const res  = await fetch('/api/admin/receipt-settings', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      })
      const json = await res.json()
      if (!res.ok) { setMsg({ ok: false, text: json.error ?? 'Save failed.' }); return }
      setForm(json.settings)
      onSaved(json.settings)
      setMsg({ ok: true, text: 'Receipt format saved.' })
    } catch {
      setMsg({ ok: false, text: 'Network error. Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="space-y-4">
        <p className="text-sm text-gray-500">
          Name, logo, contact details, colour and currency come from the other settings tabs. Save changes there before they show here.
        </p>
        <div className="grid sm:grid-cols-2 gap-4">
          {TEXT_FIELDS.map(f => (
            <label key={f.key} className="block text-sm font-medium text-gray-700">
              {f.label}
              <input className={`${INPUT} mt-1 font-normal`} value={form[f.key]} onChange={e => set(f.key, e.target.value)} />
            </label>
          ))}
          <label className="block text-sm font-medium text-gray-700">
            Paper size
            <select className={`${INPUT} mt-1 font-normal`} value={form.paper_size} onChange={e => set('paper_size', e.target.value as 'A4' | 'A5')}>
              <option value="A5">A5 (half page)</option>
              <option value="A4">A4 (full page)</option>
            </select>
          </label>
        </div>
        {LONG_FIELDS.map(f => (
          <label key={f.key} className="block text-sm font-medium text-gray-700">
            {f.label}
            <textarea rows={2} className={`${INPUT} mt-1 font-normal`} value={form[f.key]} placeholder={f.placeholder} onChange={e => set(f.key, e.target.value)} />
          </label>
        ))}
        <div className="grid sm:grid-cols-2 gap-2">
          {TOGGLES.map(t => (
            <label key={t.key} className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={form[t.key]} onChange={e => set(t.key, e.target.checked)} />
              {t.label}
            </label>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={save} disabled={saving}
            className="px-5 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition">
            {saving ? 'Saving…' : 'Save receipt format'}
          </button>
          {msg && <span role="status" className={`text-sm ${msg.ok ? 'text-green-700' : 'text-red-700'}`}>{msg.text}</span>}
        </div>
      </div>
      <iframe title="Receipt preview" srcDoc={preview} sandbox="" className="w-full h-[620px] border border-gray-200 rounded-lg bg-white" />
    </div>
  )
}
