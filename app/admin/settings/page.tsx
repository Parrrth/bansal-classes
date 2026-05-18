'use client'
// app/admin/settings/page.tsx
// Step 11 — Admin Settings & Branding
// Lets owner_admin+ configure tenant branding, contact info, feature flags,
// portal messages, social links, and landing page copy.

import { useCallback, useEffect, useRef, useState } from 'react'
import { useAdminPermissions } from '@/hooks/useAdminPermissions'

// ─── Types ───────────────────────────────────────────────────────────────────

interface TenantSettings {
  id:                        string
  name:                      string
  tagline:                   string | null
  logo_url:                  string | null
  favicon_url:               string | null
  primary_color:             string | null
  secondary_color:           string | null
  address:                   string | null
  phone:                     string | null
  email:                     string | null
  website:                   string | null
  footer_text:               string | null
  about_text:                string | null
  academic_year:             string | null
  timezone:                  string | null
  student_login_message:     string | null
  student_portal_notice:     string | null
  marquee_text:              string | null
  marquee_enabled:           boolean
  instagram_url:             string | null
  youtube_url:               string | null
  facebook_url:              string | null
  whatsapp_number:           string | null
  fee_currency:              string | null
  fee_currency_symbol:       string | null
  feature_attendance:        boolean
  feature_fees:              boolean
  feature_exams:             boolean
  feature_timetable:         boolean
  feature_resources:         boolean
  feature_announcements:     boolean
  landing_hero_title:        string | null
  landing_hero_subtitle:     string | null
  landing_hero_cta_text:     string | null
  landing_page_enabled:      boolean
  admission_open:            boolean
  admission_form_url:        string | null
  results_visibility:        string | null
  maintenance_mode:          boolean
  maintenance_message:       string | null
  allow_student_self_register: boolean
  working_days:              string[] | null
  custom_css:                string | null
}

// ─── Section wrapper ─────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-100 px-6 py-4">
        <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
      </div>
      <div className="px-6 py-5 space-y-4">{children}</div>
    </section>
  )
}

// ─── Field helpers ────────────────────────────────────────────────────────────

function Field({
  label, hint, children,
}: {
  label: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
    </div>
  )
}

const inputCls =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm ' +
  'focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-50 disabled:text-gray-400'

const textareaCls =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm resize-none ' +
  'focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-50 disabled:text-gray-400'

// ─── Toggle ──────────────────────────────────────────────────────────────────

function Toggle({
  label, checked, onChange, disabled,
}: {
  label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean
}) {
  return (
    <label className="flex items-center gap-3 cursor-pointer select-none">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent
          transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500
          disabled:opacity-50 ${
          checked ? 'bg-indigo-600' : 'bg-gray-200'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow
            transition-transform duration-200 ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
      <span className="text-sm text-gray-700">{label}</span>
    </label>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function AdminSettingsPage() {
  const { permissions: myPerms, loading: meLoading } = useAdminPermissions()

  const [settings, setSettings]   = useState<TenantSettings | null>(null)
  const [draft,    setDraft]      = useState<Partial<TenantSettings>>({})
  const [loading,  setLoading]    = useState(true)
  const [saving,   setSaving]     = useState(false)
  const [toast,    setToast]      = useState<{ msg: string; ok: boolean } | null>(null)
  const [dirty,    setDirty]      = useState(false)
  const toastTimer                = useRef<ReturnType<typeof setTimeout> | null>(null)

  const canEdit = !!myPerms?.can_edit_branding

  // ── Fetch ─────────────────────────────────────────────────────────────────
  const fetchSettings = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/settings')
      if (!res.ok) throw new Error((await res.json())?.error ?? `HTTP ${res.status}`)
      const data: TenantSettings = await res.json()
      setSettings(data)
      setDraft({})
      setDirty(false)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load settings.', false)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchSettings() }, [fetchSettings])

  // ── Toast ─────────────────────────────────────────────────────────────────
  function showToast(msg: string, ok = true) {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ msg, ok })
    toastTimer.current = setTimeout(() => setToast(null), 4000)
  }

  // ── Field change helpers ──────────────────────────────────────────────────
  function str(key: keyof TenantSettings) {
    const val = key in draft
      ? (draft[key] as string | null | undefined)
      : (settings?.[key] as string | null | undefined)
    return val ?? ''
  }

  function bool(key: keyof TenantSettings): boolean {
    const val = key in draft
      ? (draft[key] as boolean | undefined)
      : (settings?.[key] as boolean | undefined)
    return val ?? false
  }

  function setStr(key: keyof TenantSettings, value: string) {
    setDraft(d => ({ ...d, [key]: value === '' ? null : value }))
    setDirty(true)
  }

  function setBool(key: keyof TenantSettings, value: boolean) {
    setDraft(d => ({ ...d, [key]: value }))
    setDirty(true)
  }

  // ── Save ──────────────────────────────────────────────────────────────────
  async function save() {
    if (!dirty || saving) return
    setSaving(true)
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error ?? 'Save failed.')
      setSettings(data)
      setDraft({})
      setDirty(false)
      showToast('Settings saved successfully.')
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save.', false)
    } finally {
      setSaving(false)
    }
  }

  // ── Guards ────────────────────────────────────────────────────────────────
  if (meLoading || loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-indigo-600" />
      </div>
    )
  }

  if (!settings) {
    return (
      <div className="p-8 text-center text-sm text-gray-500">
        Could not load settings.{' '}
        <button onClick={fetchSettings} className="text-indigo-600 underline">Retry</button>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">

      {/* Header + save bar */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">⚙️ Institute Settings</h1>
          <p className="mt-1 text-sm text-gray-500">
            Configure branding, contact info, portal messages, and feature flags.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {dirty && (
            <button
              onClick={() => { setDraft({}); setDirty(false) }}
              className="text-sm text-gray-500 hover:text-gray-700 underline"
            >
              Discard
            </button>
          )}
          <button
            onClick={save}
            disabled={!dirty || saving || !canEdit}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5
              text-sm font-medium text-white hover:bg-indigo-700
              disabled:opacity-50 transition-colors
              focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {saving ? 'Saving\u2026' : dirty ? '\uD83D\uDCBE Save Changes' : 'Saved'}
          </button>
        </div>
      </div>

      {/* Permission notice */}
      {!canEdit && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          \u26A0\uFE0F You have read-only access to settings. Contact a superadmin to request edit access.
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 rounded-xl px-5 py-3 text-sm font-medium
          shadow-xl ${ toast.ok ? 'bg-emerald-600' : 'bg-red-600' } text-white`}>
          {toast.msg}
        </div>
      )}

      {/* ── 1. Identity & Branding ─────────────────────────────────────── */}
      <Section title="\uD83C\uDFA8 Identity & Branding">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Institute Name *">
            <input
              className={inputCls} type="text" value={str('name')}
              disabled={!canEdit}
              onChange={e => setStr('name', e.target.value)}
            />
          </Field>
          <Field label="Tagline">
            <input
              className={inputCls} type="text" value={str('tagline')}
              placeholder="e.g. Shaping Future Engineers"
              disabled={!canEdit}
              onChange={e => setStr('tagline', e.target.value)}
            />
          </Field>
          <Field label="Logo URL" hint="Public URL to your institute logo image.">
            <input
              className={inputCls} type="url" value={str('logo_url')}
              placeholder="https://"
              disabled={!canEdit}
              onChange={e => setStr('logo_url', e.target.value)}
            />
          </Field>
          <Field label="Favicon URL" hint="Small icon shown in browser tabs.">
            <input
              className={inputCls} type="url" value={str('favicon_url')}
              placeholder="https://"
              disabled={!canEdit}
              onChange={e => setStr('favicon_url', e.target.value)}
            />
          </Field>
          <Field label="Primary Colour" hint="Used for buttons, links, and highlights.">
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={str('primary_color') || '#01696f'}
                disabled={!canEdit}
                onChange={e => setStr('primary_color', e.target.value)}
                className="h-9 w-14 rounded border border-gray-300 cursor-pointer disabled:opacity-50"
              />
              <input
                className={inputCls} type="text"
                value={str('primary_color')}
                placeholder="#01696f"
                disabled={!canEdit}
                onChange={e => setStr('primary_color', e.target.value)}
              />
            </div>
          </Field>
          <Field label="Secondary Colour">
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={str('secondary_color') || '#ffffff'}
                disabled={!canEdit}
                onChange={e => setStr('secondary_color', e.target.value)}
                className="h-9 w-14 rounded border border-gray-300 cursor-pointer disabled:opacity-50"
              />
              <input
                className={inputCls} type="text"
                value={str('secondary_color')}
                placeholder="#ffffff"
                disabled={!canEdit}
                onChange={e => setStr('secondary_color', e.target.value)}
              />
            </div>
          </Field>
        </div>
      </Section>

      {/* ── 2. Contact & Location ──────────────────────────────────────── */}
      <Section title="\uD83D\uDCCD Contact & Location">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Address">
            <input className={inputCls} type="text" value={str('address')} disabled={!canEdit}
              onChange={e => setStr('address', e.target.value)} />
          </Field>
          <Field label="Phone">
            <input className={inputCls} type="tel" value={str('phone')} disabled={!canEdit}
              onChange={e => setStr('phone', e.target.value)} />
          </Field>
          <Field label="Contact Email">
            <input className={inputCls} type="email" value={str('email')} disabled={!canEdit}
              onChange={e => setStr('email', e.target.value)} />
          </Field>
          <Field label="Website">
            <input className={inputCls} type="url" value={str('website')} disabled={!canEdit}
              placeholder="https://" onChange={e => setStr('website', e.target.value)} />
          </Field>
        </div>
        <Field label="Footer Text">
          <input className={inputCls} type="text" value={str('footer_text')} disabled={!canEdit}
            placeholder="\u00A9 2026 Your Institute Name. All rights reserved."
            onChange={e => setStr('footer_text', e.target.value)} />
        </Field>
        <Field label="About Text" hint="Short description shown on the public landing page.">
          <textarea rows={3} className={textareaCls} value={str('about_text')} disabled={!canEdit}
            onChange={e => setStr('about_text', e.target.value)} />
        </Field>
      </Section>

      {/* ── 3. Social Links ───────────────────────────────────────────── */}
      <Section title="\uD83D\uDD17 Social Links">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Instagram">
            <input className={inputCls} type="url" value={str('instagram_url')} disabled={!canEdit}
              placeholder="https://instagram.com/" onChange={e => setStr('instagram_url', e.target.value)} />
          </Field>
          <Field label="YouTube">
            <input className={inputCls} type="url" value={str('youtube_url')} disabled={!canEdit}
              placeholder="https://youtube.com/" onChange={e => setStr('youtube_url', e.target.value)} />
          </Field>
          <Field label="Facebook">
            <input className={inputCls} type="url" value={str('facebook_url')} disabled={!canEdit}
              placeholder="https://facebook.com/" onChange={e => setStr('facebook_url', e.target.value)} />
          </Field>
          <Field label="WhatsApp Number" hint="Include country code, e.g. +91 98765 43210">
            <input className={inputCls} type="tel" value={str('whatsapp_number')} disabled={!canEdit}
              placeholder="+91" onChange={e => setStr('whatsapp_number', e.target.value)} />
          </Field>
        </div>
      </Section>

      {/* ── 4. Student Portal Messages ────────────────────────────────── */}
      <Section title="\uD83C\uDF93 Student Portal Messages">
        <Field label="Login Page Message">
          <input className={inputCls} type="text" value={str('student_login_message')} disabled={!canEdit}
            placeholder="Welcome back! Please login to continue."
            onChange={e => setStr('student_login_message', e.target.value)} />
        </Field>
        <Field label="Portal Notice" hint="Shown as a banner inside the student dashboard.">
          <textarea rows={2} className={textareaCls} value={str('student_portal_notice')} disabled={!canEdit}
            placeholder="e.g. Exams begin on 20 May. Download admit cards from Results section."
            onChange={e => setStr('student_portal_notice', e.target.value)} />
        </Field>
        <Field label="Marquee / Scrolling Text" hint="Ticker displayed at the top of the portal.">
          <input className={inputCls} type="text" value={str('marquee_text')} disabled={!canEdit}
            onChange={e => setStr('marquee_text', e.target.value)} />
        </Field>
        <Toggle label="Enable scrolling marquee" checked={bool('marquee_enabled')}
          onChange={v => setBool('marquee_enabled', v)} disabled={!canEdit} />
      </Section>

      {/* ── 5. Landing Page ───────────────────────────────────────────── */}
      <Section title="\uD83C\uDF10 Landing Page">
        <Toggle label="Landing page enabled (public homepage)" checked={bool('landing_page_enabled')}
          onChange={v => setBool('landing_page_enabled', v)} disabled={!canEdit} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <Field label="Hero Title">
            <input className={inputCls} type="text" value={str('landing_hero_title')} disabled={!canEdit}
              placeholder="Preparing Tomorrow's Leaders" onChange={e => setStr('landing_hero_title', e.target.value)} />
          </Field>
          <Field label="Hero Subtitle">
            <input className={inputCls} type="text" value={str('landing_hero_subtitle')} disabled={!canEdit}
              placeholder="Expert coaching for JEE \u00B7 NEET \u00B7 Boards" onChange={e => setStr('landing_hero_subtitle', e.target.value)} />
          </Field>
          <Field label="Hero CTA Button Text">
            <input className={inputCls} type="text" value={str('landing_hero_cta_text')} disabled={!canEdit}
              placeholder="Student Portal" onChange={e => setStr('landing_hero_cta_text', e.target.value)} />
          </Field>
        </div>
        <div className="pt-2 space-y-3">
          <Toggle label="Admissions open" checked={bool('admission_open')}
            onChange={v => setBool('admission_open', v)} disabled={!canEdit} />
          <Field label="Admission Form URL" hint="Link to your online admission form.">
            <input className={inputCls} type="url" value={str('admission_form_url')} disabled={!canEdit}
              placeholder="https://forms.google.com/" onChange={e => setStr('admission_form_url', e.target.value)} />
          </Field>
        </div>
      </Section>

      {/* ── 6. Feature Flags ──────────────────────────────────────────── */}
      <Section title="\uD83D\uDD27 Feature Flags">
        <p className="text-xs text-gray-400 -mt-1 mb-2">
          Disabling a feature hides it from both the admin dashboard and student portal.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {([
            ['feature_attendance',    '\uD83D\uDCCB Attendance'],
            ['feature_fees',          '\uD83D\uDCB0 Fees & Payments'],
            ['feature_exams',         '\uD83D\uDCDD Exams & Results'],
            ['feature_timetable',     '\uD83D\uDDD3\uFE0F Timetable'],
            ['feature_resources',     '\uD83D\uDCC2 Resources'],
            ['feature_announcements', '\uD83D\uDCE3 Announcements'],
          ] as [keyof TenantSettings, string][]).map(([key, label]) => (
            <Toggle key={key} label={label} checked={bool(key)}
              onChange={v => setBool(key, v)} disabled={!canEdit} />
          ))}
        </div>
      </Section>

      {/* ── 7. Academic Settings ──────────────────────────────────────── */}
      <Section title="\uD83C\uDF93 Academic Settings">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Academic Year" hint="Displayed throughout the platform.">
            <input className={inputCls} type="text" value={str('academic_year')} disabled={!canEdit}
              placeholder="2025-26" onChange={e => setStr('academic_year', e.target.value)} />
          </Field>
          <Field label="Timezone" hint="Used for dates and timestamps.">
            <input className={inputCls} type="text" value={str('timezone')} disabled={!canEdit}
              placeholder="Asia/Kolkata" onChange={e => setStr('timezone', e.target.value)} />
          </Field>
          <Field label="Fee Currency Code">
            <input className={inputCls} type="text" value={str('fee_currency')} disabled={!canEdit}
              placeholder="INR" onChange={e => setStr('fee_currency', e.target.value)} />
          </Field>
          <Field label="Fee Currency Symbol">
            <input className={inputCls} type="text" value={str('fee_currency_symbol')} disabled={!canEdit}
              placeholder="\u20B9" onChange={e => setStr('fee_currency_symbol', e.target.value)} />
          </Field>
          <Field label="Results Visibility">
            <select
              className={inputCls} value={str('results_visibility')} disabled={!canEdit}
              onChange={e => setStr('results_visibility', e.target.value)}
            >
              <option value="students-only">Students only</option>
              <option value="public">Public</option>
              <option value="admins-only">Admins only</option>
            </select>
          </Field>
        </div>
        <Toggle label="Allow students to self-register (open enrolment)"
          checked={bool('allow_student_self_register')}
          onChange={v => setBool('allow_student_self_register', v)} disabled={!canEdit} />
      </Section>

      {/* ── 8. Maintenance Mode ───────────────────────────────────────── */}
      <Section title="\uD83D\uDEA7 Maintenance Mode">
        <Toggle label="Enable maintenance mode (hides portal from students)"
          checked={bool('maintenance_mode')}
          onChange={v => setBool('maintenance_mode', v)} disabled={!canEdit} />
        <Field label="Maintenance Message" hint="Shown to users when maintenance mode is on.">
          <textarea rows={2} className={textareaCls} value={str('maintenance_message')} disabled={!canEdit}
            onChange={e => setStr('maintenance_message', e.target.value)} />
        </Field>
      </Section>

    </div>
  )
}
