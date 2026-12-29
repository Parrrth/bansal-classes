'use client'
// app/admin/superadmin/create-institute/page.tsx
// Phase A Task 4 — First-run / re-run Institute Setup Wizard
// 3-step wizard: Identity → Branding → Review & Confirm

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAdminPermissions } from '@/hooks/useAdminPermissions'

// ─── Types ───────────────────────────────────────────────────────────────────

interface WizardData {
  // Step 1
  name:          string
  slug:          string
  tagline:       string
  contact_email: string
  contact_phone: string
  address:       string
  superadmin_name:  string
  superadmin_email: string
  // Step 2
  primary_color:   string
  secondary_color: string
  logo_url:        string
  favicon_url:     string
  seo_title:       string
  seo_description: string
}

const STEPS = [
  { id: 1, label: 'Identity',  icon: '🏫' },
  { id: 2, label: 'Branding',  icon: '🎨' },
  { id: 3, label: 'Confirm',   icon: '✅' },
]

const DEFAULT_DATA: WizardData = {
  name:            '',
  slug:            '',
  tagline:         '',
  contact_email:   '',
  contact_phone:   '',
  address:         '',
  superadmin_name:  '',
  superadmin_email: '',
  primary_color:   '#01696f',
  secondary_color: '#059669',
  logo_url:        '',
  favicon_url:     '',
  seo_title:       '',
  seo_description: '',
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60)
}

function Field({
  label, hint, children,
}: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-gray-400">{hint}</p>}
    </div>
  )
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-lg border border-gray-300 px-3 py-2 text-sm
        focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500
        disabled:bg-gray-50 disabled:text-gray-400
        ${props.className ?? ''}`}
    />
  )
}

function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      rows={3}
      className={`w-full rounded-lg border border-gray-300 px-3 py-2 text-sm
        focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500
        resize-none ${props.className ?? ''}`}
    />
  )
}

// ─── Step Components ──────────────────────────────────────────────────────────

function StepIdentity({ data, rootDomain, onChange }: { data: WizardData; rootDomain: string | null; onChange: (d: Partial<WizardData>) => void }) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-gray-900">Institute Identity</h2>
        <p className="text-sm text-gray-500 mt-1">
          This information appears on the student portal, emails, and public landing page.
        </p>
      </div>

      <Field label="Institute Name *" hint="e.g. Bansal Classes, Aakash Institute">
        <Input
          type="text"
          required
          value={data.name}
          placeholder="My Institute"
          onChange={e => {
            const name = e.target.value
            onChange({
              name,
              // Auto-generate slug only if user hasn't manually edited it yet
              slug: data.slug === slugify(data.name) || data.slug === ''
                ? slugify(name)
                : data.slug,
            })
          }}
        />
      </Field>

      <Field
        label="Web address *"
        hint="Lowercase letters, numbers and hyphens. It cannot be changed later from Settings."
      >
        <div className="flex items-center gap-2">
          <Input
            type="text"
            required
            value={data.slug}
            placeholder="my-institute"
            onChange={e => onChange({ slug: slugify(e.target.value) })}
          />
          <span className="text-sm text-gray-400 whitespace-nowrap">.{rootDomain ?? 'your-domain.com'}</span>
        </div>
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <Field label="Superadmin name *" hint="The head of this institute. Each institute has exactly one.">
          <Input type="text" required value={data.superadmin_name} placeholder="e.g. Ravi Sharma"
            onChange={e => onChange({ superadmin_name: e.target.value })} />
        </Field>
        <Field label="Superadmin email *" hint="Their login details are sent here.">
          <Input type="email" required value={data.superadmin_email} placeholder="owner@myinstitute.com"
            onChange={e => onChange({ superadmin_email: e.target.value })} />
        </Field>
      </div>

      <Field label="Tagline" hint="Short description shown below the institute name">
        <Input
          type="text"
          value={data.tagline}
          placeholder="Excellence in Education Since 1995"
          onChange={e => onChange({ tagline: e.target.value })}
        />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <Field label="Contact Email">
          <Input
            type="email"
            value={data.contact_email}
            placeholder="info@myinstitute.com"
            onChange={e => onChange({ contact_email: e.target.value })}
          />
        </Field>
        <Field label="Contact Phone">
          <Input
            type="tel"
            value={data.contact_phone}
            placeholder="+91 98765 43210"
            onChange={e => onChange({ contact_phone: e.target.value })}
          />
        </Field>
      </div>

      <Field label="Address">
        <Textarea
          value={data.address}
          placeholder="123, Main Street, Kota, Rajasthan 324005"
          onChange={e => onChange({ address: e.target.value })}
        />
      </Field>
    </div>
  )
}

function StepBranding({ data, onChange }: { data: WizardData; onChange: (d: Partial<WizardData>) => void }) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-gray-900">Branding & SEO</h2>
        <p className="text-sm text-gray-500 mt-1">
          Colours and meta tags that define how your institute appears across the platform and on Google.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <Field label="Primary Colour" hint="Main brand colour — used for buttons, links, accents">
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={data.primary_color}
              onChange={e => onChange({ primary_color: e.target.value })}
              className="h-10 w-16 rounded cursor-pointer border border-gray-300"
            />
            <Input
              type="text"
              value={data.primary_color}
              onChange={e => onChange({ primary_color: e.target.value })}
              placeholder="#01696f"
              className="flex-1"
            />
          </div>
        </Field>

        <Field label="Secondary Colour" hint="Used for hover states and secondary accents">
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={data.secondary_color}
              onChange={e => onChange({ secondary_color: e.target.value })}
              className="h-10 w-16 rounded cursor-pointer border border-gray-300"
            />
            <Input
              type="text"
              value={data.secondary_color}
              onChange={e => onChange({ secondary_color: e.target.value })}
              placeholder="#059669"
              className="flex-1"
            />
          </div>
        </Field>
      </div>

      {/* Live colour preview */}
      <div className="rounded-xl border border-gray-200 overflow-hidden">
        <div
          className="h-3"
          style={{ background: `linear-gradient(to right, ${data.primary_color}, ${data.secondary_color})` }}
        />
        <div className="p-4 bg-white flex items-center gap-3">
          <button
            type="button"
            style={{ background: data.primary_color }}
            className="px-4 py-2 rounded-lg text-white text-sm font-medium"
          >
            Primary Button
          </button>
          <button
            type="button"
            style={{ background: data.secondary_color }}
            className="px-4 py-2 rounded-lg text-white text-sm font-medium"
          >
            Secondary
          </button>
          <span className="text-xs text-gray-400">Live preview</span>
        </div>
      </div>

      <Field label="Logo URL" hint="Direct URL to your logo image (PNG/SVG recommended, max 200×200px)">
        <Input
          type="url"
          value={data.logo_url}
          placeholder="https://example.com/logo.png"
          onChange={e => onChange({ logo_url: e.target.value })}
        />
      </Field>

      <Field label="Favicon URL" hint="16×16 or 32×32 .ico or .png — shown in browser tabs">
        <Input
          type="url"
          value={data.favicon_url}
          placeholder="https://example.com/favicon.ico"
          onChange={e => onChange({ favicon_url: e.target.value })}
        />
      </Field>

      <Field
        label="SEO Title"
        hint="Browser tab title and Google search headline. Leave blank to use Institute Name."
      >
        <Input
          type="text"
          value={data.seo_title}
          placeholder={data.name || 'My Institute — Official Portal'}
          onChange={e => onChange({ seo_title: e.target.value })}
        />
      </Field>

      <Field label="SEO Description" hint="Google search preview text. 140–160 characters recommended.">
        <Textarea
          value={data.seo_description}
          placeholder="Official student portal for course results, attendance, and announcements."
          onChange={e => onChange({ seo_description: e.target.value })}
        />
      </Field>
    </div>
  )
}

function StepReview({ data }: { data: WizardData }) {
  const rows: { label: string; value: string }[] = [
    { label: 'Name',             value: data.name || '—' },
    { label: 'Web address',      value: data.slug || '—' },
    { label: 'Superadmin',       value: `${data.superadmin_name} (${data.superadmin_email})` },
    { label: 'Tagline',          value: data.tagline || '—' },
    { label: 'Contact Email',    value: data.contact_email || '—' },
    { label: 'Contact Phone',    value: data.contact_phone || '—' },
    { label: 'Address',          value: data.address || '—' },
    { label: 'Primary Colour',   value: data.primary_color },
    { label: 'Secondary Colour', value: data.secondary_color },
    { label: 'Logo URL',         value: data.logo_url || '—' },
    { label: 'Favicon URL',      value: data.favicon_url || '—' },
    { label: 'SEO Title',        value: data.seo_title || `(use institute name)` },
    { label: 'SEO Description',  value: data.seo_description || '—' },
  ]

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-gray-900">Review & Confirm</h2>
        <p className="text-sm text-gray-500 mt-1">
          Check all details before saving. The institute&apos;s own admin can edit everything except
          the web address later in <span className="font-medium">Settings</span>.
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 overflow-hidden divide-y divide-gray-100">
        {rows.map(row => (
          <div key={row.label} className="flex items-start gap-4 px-5 py-3">
            <span className="w-40 shrink-0 text-xs font-semibold text-gray-400 uppercase tracking-wide pt-0.5">
              {row.label}
            </span>
            <span className="text-sm text-gray-800 break-all">
              {row.label.includes('Colour') ? (
                <span className="inline-flex items-center gap-2">
                  <span
                    className="inline-block h-4 w-4 rounded-full border border-gray-200"
                    style={{ background: row.value }}
                  />
                  {row.value}
                </span>
              ) : row.value}
            </span>
          </div>
        ))}
      </div>

      <div className="rounded-xl bg-teal-50 border border-teal-200 p-4 space-y-1">
        <p className="text-sm font-semibold text-teal-800">✅ What happens when you click Save:</p>
        <ul className="text-sm text-teal-700 space-y-0.5 list-disc list-inside">
          <li>A <strong>new, separate institute</strong> is created. Existing institutes are not changed</li>
          <li><strong>{data.superadmin_name}</strong> becomes its superadmin and gets a temporary password by email</li>
          <li>A <strong>General Batch</strong> and a <strong>Welcome Announcement</strong> are added to it</li>
          <li>An audit log entry is recorded for this setup action</li>
        </ul>
      </div>
    </div>
  )
}

// ─── Main Wizard ──────────────────────────────────────────────────────────────

export default function CreateInstitutePage() {
  const router = useRouter()
  const { is_platform_owner: allowed, loading: meLoading } = useAdminPermissions()

  const [step,    setStep]    = useState(1)
  const [data,    setData]    = useState<WizardData>(DEFAULT_DATA)
  const [saving,  setSaving]  = useState(false)
  const [err,     setErr]     = useState<string | null>(null)
  const [done,    setDone]    = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [url,     setUrl]     = useState<string | null>(null)
  const [rootDomain, setRootDomain] = useState<string | null>(null)
  const [seeded,  setSeeded]  = useState<{ default_batch: boolean; welcome_announcement: boolean } | null>(null)

  useEffect(() => {
    fetch('/api/admin/superadmin/institutes')
      .then(r => (r.ok ? r.json() : null))
      .then(d => setRootDomain(d?.rootDomain ?? null))
      .catch(() => {})
  }, [])

  function update(partial: Partial<WizardData>) {
    setData(prev => ({ ...prev, ...partial }))
  }

  function canProceed(): boolean {
    if (step === 1) return !!data.name.trim() && !!data.slug.trim() && !!data.superadmin_name.trim() && /^\S+@\S+\.\S+$/.test(data.superadmin_email.trim())
    return true
  }

  async function handleSave() {
    setErr(null)
    setSaving(true)
    try {
      const res = await fetch('/api/admin/superadmin/institutes/setup', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(data),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error ?? 'Setup failed.')
      setSeeded(json.seeded)
      setUrl(json.url)
      setEmailSent(json.emailSent)
      setDone(true)
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Unknown error.')
    } finally {
      setSaving(false)
    }
  }

  // ── Access guard ────────────────────────────────────────────────────────────
  if (meLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-teal-600" />
      </div>
    )
  }
  if (!allowed) {
    return (
      <div className="p-10 text-center">
        <p className="text-3xl mb-3">🔒</p>
        <p className="text-gray-500 text-sm">This area is only for the platform team.</p>
      </div>
    )
  }

  // ── Success screen ───────────────────────────────────────────────────────────
  if (done) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-6">
        <div className="text-5xl">🎉</div>
        <h1 className="text-2xl font-bold text-gray-900">
          {data.name} is ready!
        </h1>
        <p className="text-sm text-gray-500">
          The new institute has been created. Here&apos;s what was set up:
        </p>

        <div className="rounded-xl border border-gray-200 bg-white divide-y divide-gray-100 text-left">
          {[
            { label: '⚙️ Institute settings saved',  done: true },
            { label: '📚 General Batch created',      done: seeded?.default_batch ?? false,        skip: !seeded?.default_batch },
            { label: '📢 Welcome Announcement posted', done: seeded?.welcome_announcement ?? false, skip: !seeded?.welcome_announcement },
          ].map(item => (
            <div key={item.label} className="flex items-center gap-3 px-5 py-3">
              <span className={`text-lg ${item.skip ? 'opacity-40' : ''}`}>
                {item.done ? '✅' : '⏭️'}
              </span>
              <span className={`text-sm ${ item.skip ? 'text-gray-400 line-through' : 'text-gray-700' }`}>
                {item.label}
                {item.skip && ' (failed, please add it yourself)'}
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-blue-50 border border-blue-200 p-4 text-left">
          <p className="text-sm font-semibold text-blue-800 mb-2">📋 Next steps:</p>
          <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
            <li>
              {emailSent
                ? <>Login details were sent to <strong>{data.superadmin_email}</strong></>
                : <><strong>The email to {data.superadmin_email} could not be sent.</strong> Send it again from Institutes</>}
            </li>
            <li>{data.superadmin_name} signs in, chooses a password, and completes Settings, batches, students and fees</li>
            <li>
              {url
                ? <>Share its website: <a href={url} className="font-semibold underline break-all">{url}</a></>
                : <>Its website opens once your domain is connected (the ROOT_DOMAIN setting)</>}
            </li>
          </ol>
        </div>

        <div className="flex gap-3 justify-center">
          <button
            onClick={() => router.push('/admin/superadmin')}
            className="px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-medium
              hover:bg-teal-700 transition-colors"
          >
            Back to Institutes
          </button>
        </div>
      </div>
    )
  }

  // ── Wizard ───────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto px-4 py-8">

      {/* Header */}
      <div className="mb-8">
        <button
          onClick={() => router.push('/admin/superadmin')}
          className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1 mb-4 transition-colors"
        >
          ← Back to Institutes
        </button>
        <h1 className="text-2xl font-bold text-gray-900">🏫 Create a New Institute</h1>
        <p className="text-sm text-gray-500 mt-1">
          Adds a separate institute in 3 steps. Your existing institutes are not changed.
        </p>
      </div>

      {/* Progress bar */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-3">
          {STEPS.map((s, i) => (
            <div key={s.id} className="flex items-center gap-2 flex-1">
              <button
                onClick={() => {
                  // Only allow jumping back, not forward past current step
                  if (s.id < step) setStep(s.id)
                }}
                className={`flex items-center justify-center h-9 w-9 rounded-full text-sm font-bold
                  transition-all border-2 ${
                  s.id === step
                    ? 'border-teal-600 bg-teal-600 text-white shadow-md'
                    : s.id < step
                    ? 'border-teal-400 bg-teal-50 text-teal-700 cursor-pointer hover:bg-teal-100'
                    : 'border-gray-200 bg-white text-gray-400 cursor-default'
                }`}
              >
                {s.id < step ? '✓' : s.icon}
              </button>
              <span className={`text-xs font-medium hidden sm:block ${
                s.id === step ? 'text-teal-700' : s.id < step ? 'text-teal-500' : 'text-gray-400'
              }`}>
                {s.label}
              </span>
              {i < STEPS.length - 1 && (
                <div className={`flex-1 h-0.5 mx-2 rounded ${
                  step > s.id ? 'bg-teal-400' : 'bg-gray-200'
                }`} />
              )}
            </div>
          ))}
        </div>
        <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
          <div
            className="h-full bg-teal-500 rounded-full transition-all duration-500"
            style={{ width: `${((step - 1) / (STEPS.length - 1)) * 100}%` }}
          />
        </div>
      </div>

      {/* Step content */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 mb-6">
        {step === 1 && <StepIdentity data={data} rootDomain={rootDomain} onChange={update} />}
        {step === 2 && <StepBranding data={data} onChange={update} />}
        {step === 3 && <StepReview   data={data} />}
      </div>

      {/* Error */}
      {err && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {err}
        </div>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => step > 1 ? setStep(s => s - 1) : router.push('/admin/superadmin')}
          className="px-5 py-2.5 rounded-xl border border-gray-300 text-sm font-medium text-gray-700
            hover:bg-gray-50 transition-colors"
        >
          {step === 1 ? 'Cancel' : '← Back'}
        </button>

        {step < STEPS.length ? (
          <button
            onClick={() => setStep(s => s + 1)}
            disabled={!canProceed()}
            className="px-6 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-medium
              hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Next →
          </button>
        ) : (
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-medium
              hover:bg-teal-700 disabled:opacity-60 transition-colors flex items-center gap-2"
          >
            {saving
              ? (<><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Saving…</>)
              : '🚀 Create Institute'
            }
          </button>
        )}
      </div>
    </div>
  )
}
