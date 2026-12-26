// lib/receipt.ts
// One fee-receipt format, used by the on-screen preview, printing and the
// settings preview. Everything institute-specific comes from its own settings row.

export type ReceiptSettings = {
  title: string
  prefix: string
  header_note: string
  footer_text: string
  terms: string
  signatory_label: string
  show_logo: boolean
  show_contact: boolean
  show_balance: boolean
  show_signature: boolean
  paper_size: 'A4' | 'A5'
}

export const DEFAULT_RECEIPT_SETTINGS: ReceiptSettings = {
  title: 'Fee Receipt',
  prefix: 'RCP',
  header_note: '',
  footer_text: 'Thank you for your payment.',
  terms: '',
  signatory_label: 'Authorised Signatory',
  show_logo: true,
  show_contact: true,
  show_balance: true,
  show_signature: true,
  paper_size: 'A5',
}

export type ReceiptInstitute = {
  name: string
  tagline: string | null
  address: string | null
  phone: string | null
  email: string | null
  logo_url: string | null
  primary_color: string | null
  currency_symbol: string
}

export type ReceiptData = {
  receipt_no: string
  status: 'paid' | 'waived'
  date: string | null
  due_date?: string | null
  student_name: string
  student_code: string | null
  batch_name: string | null
  installment_no: number
  label: string | null
  amount: number
  discount: number
  net: number
  payment_method: string | null
  note: string | null
  total: number
  settled: number
  balance: number
}

export type FullReceipt = { receipt: ReceiptData; institute: ReceiptInstitute; settings: ReceiptSettings }

/** Keeps only known fields of the right type; anything else falls back to the default. */
export function parseReceiptSettings(raw: unknown): ReceiptSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const text = (key: keyof ReceiptSettings, max: number) =>
    typeof input[key] === 'string' ? (input[key] as string).trim().slice(0, max) : DEFAULT_RECEIPT_SETTINGS[key] as string
  const flag = (key: keyof ReceiptSettings) =>
    typeof input[key] === 'boolean' ? input[key] as boolean : DEFAULT_RECEIPT_SETTINGS[key] as boolean
  return {
    title:           text('title', 60) || DEFAULT_RECEIPT_SETTINGS.title,
    prefix:          text('prefix', 12).replace(/[^A-Za-z0-9/-]/g, '') || DEFAULT_RECEIPT_SETTINGS.prefix,
    header_note:     text('header_note', 200),
    footer_text:     text('footer_text', 300),
    terms:           text('terms', 1000),
    signatory_label: text('signatory_label', 60) || DEFAULT_RECEIPT_SETTINGS.signatory_label,
    show_logo:       flag('show_logo'),
    show_contact:    flag('show_contact'),
    show_balance:    flag('show_balance'),
    show_signature:  flag('show_signature'),
    paper_size:      input.paper_size === 'A4' ? 'A4' : 'A5',
  }
}

/** Stable: reprinting the same payment always gives the same number. */
export function receiptNumber(prefix: string, fee: { id: string; installment_no: number; paid_at: string | null }, studentCode: string | null) {
  const year = new Date(fee.paid_at ?? Date.now()).getFullYear()
  return `${prefix}-${year}-${studentCode || fee.id.slice(0, 6).toUpperCase()}-${String(fee.installment_no).padStart(3, '0')}`
}

export const METHOD_LABELS: Record<string, string> = {
  cash: 'Cash', upi: 'UPI', bank_transfer: 'Bank Transfer',
  cheque: 'Cheque', dd: 'Demand Draft', online: 'Online', other: 'Other',
}

const esc = (v: unknown) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
const multiline = (v: string) => esc(v).replace(/\n/g, '<br>')

/** A complete, self-contained page, so printing it can never pick up the app around it. */
export function receiptHtml({ receipt: r, institute: i, settings: s }: FullReceipt): string {
  const color  = /^#[0-9a-f]{3,8}$/i.test(i.primary_color ?? '') ? i.primary_color! : '#1d4ed8'
  const money  = (n: number) => `${esc(i.currency_symbol)}${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const date   = r.date ? new Date(r.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }) : ''
  const row    = (label: string, value: string | null) => value ? `<tr><th>${esc(label)}</th><td>${esc(value)}</td></tr>` : ''
  const amount = (label: string, value: string, cls = '') => `<tr class="${cls}"><th>${esc(label)}</th><td>${value}</td></tr>`
  const waived = r.status === 'waived'
  const contact = [i.address, i.phone && `Ph: ${i.phone}`, i.email].filter(Boolean).join(' | ')

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(r.receipt_no)}</title>
<style>
  @page { size: ${s.paper_size} portrait; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 10mm; font: ${s.paper_size === 'A4' ? 14 : 12}px/1.5 system-ui, "Noto Sans", "Segoe UI", Arial, sans-serif; color: #1f2937; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  header { display: flex; align-items: center; gap: 14px; padding-bottom: 12px; border-bottom: 3px solid ${color}; }
  header img { max-height: 60px; max-width: 130px; object-fit: contain; }
  h1 { margin: 0; font-size: 1.55em; line-height: 1.2; color: ${color}; }
  .muted { color: #6b7280; font-size: .88em; }
  h2 { margin: 14px 0 10px; text-align: center; font-size: 1.1em; letter-spacing: .08em; text-transform: uppercase; }
  .meta { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
  th, td { padding: 6px 9px; border: 1px solid #e5e7eb; vertical-align: top; overflow-wrap: anywhere; }
  th { width: 40%; text-align: left; font-weight: 500; color: #4b5563; background: #f9fafb; }
  .money td { text-align: right; font-variant-numeric: tabular-nums; }
  .total th, .total td { font-size: 1.15em; font-weight: 700; color: ${color}; background: #fff; }
  .terms { font-size: .85em; color: #4b5563; margin-bottom: 12px; }
  .sign { margin: 38px 0 12px auto; width: 45%; border-top: 1px solid #6b7280; padding-top: 4px; text-align: center; font-size: .88em; }
  footer { text-align: center; padding-top: 10px; border-top: 1px dashed #d1d5db; }
</style></head><body>
<header>
  ${s.show_logo && i.logo_url ? `<img src="${esc(i.logo_url)}" alt="">` : ''}
  <div><h1>${esc(i.name)}</h1>
  ${i.tagline ? `<div class="muted">${esc(i.tagline)}</div>` : ''}
  ${s.show_contact && contact ? `<div class="muted">${esc(contact)}</div>` : ''}
  ${s.header_note ? `<div class="muted">${multiline(s.header_note)}</div>` : ''}</div>
</header>
<h2>${esc(s.title)}</h2>
<div class="meta"><span>Receipt No: <b>${esc(r.receipt_no)}</b></span>${date ? `<span>Date: <b>${esc(date)}</b></span>` : ''}</div>
<table>
  ${row('Student', r.student_name)}${row('Student ID', r.student_code)}${row('Batch', r.batch_name)}
  ${row('Installment', `${r.installment_no}${r.label ? ` - ${r.label}` : ''}`)}
  ${waived ? '' : row('Payment method', r.payment_method ? METHOD_LABELS[r.payment_method] ?? r.payment_method : null)}
  ${row('Note', r.note)}
</table>
<table class="money">
  ${r.discount > 0 || waived ? amount('Fee', money(r.amount)) : ''}
  ${r.discount > 0 ? amount('Concession', `- ${money(r.discount)}`) : ''}
  ${waived ? amount('Fee waived', money(r.net), 'total') : amount('Amount paid', money(r.net), 'total')}
  ${s.show_balance ? amount('Balance due on all installments', money(r.balance)) : ''}
</table>
${s.terms ? `<div class="terms">${multiline(s.terms)}</div>` : ''}
${s.show_signature ? `<div class="sign">${esc(s.signatory_label)}</div>` : ''}
<footer>${s.footer_text ? `<div>${multiline(s.footer_text)}</div>` : ''}<div class="muted">This is a computer-generated receipt.</div></footer>
</body></html>`
}
