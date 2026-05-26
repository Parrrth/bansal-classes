'use client'
// app/admin/settings/page.tsx
// Complete settings page — 8 tabs covering every DB column in tenant_settings.
// Tabs: Branding · Contact & Social · Landing Page · Admissions · Academic · Features · SEO & Advanced · System

import { useCallback, useEffect, useRef, useState } from 'react'
import { useAdminPermissions } from '@/hooks/useAdminPermissions'

// ─── Types ────────────────────────────────────────────────────────────────────

interface TenantSettings {
  id:                           string
  name:                         string
  tagline:                      string | null
  logo_url:                     string | null
  favicon_url:                  string | null
  primary_color:                string | null
  secondary_color:              string | null
  accent_color:                 string | null
  text_color:                   string | null
  background_color:             string | null
  custom_css:                   string | null
  address:                      string | null
  phone:                        string | null
  email:                        string | null
  contact_phone:                string | null
  contact_email:                string | null
  website:                      string | null
  footer_text:                  string | null
  about_text:                   string | null
  instagram_url:                string | null
  youtube_url:                  string | null
  facebook_url:                 string | null
  whatsapp_number:              string | null
  landing_page_enabled:         boolean
  landing_hero_title:           string | null
  landing_hero_subtitle:        string | null
  landing_hero_cta_text:        string | null
  landing_features_json:        unknown
  testimonials_json:            unknown
  admission_open:               boolean
  show_admission_form:          boolean
  admission_form_url:           string | null
  admission_deadline:           string | null
  admission_note:               string | null
  admission_closed_message:     string | null
  student_login_message:        string | null
  student_portal_notice:        string | null
  marquee_text:                 string | null
  marquee_enabled:              boolean
  results_visibility:           string | null
  allow_student_self_register:  boolean
  academic_year:                string | null
  timezone:                     string | null
  working_days:                 string[] | null
  date_format:                  string | null
  language:                     string | null
  fee_currency:                 string | null
  fee_currency_symbol:          string | null
  feature_attendance:           boolean
  feature_fees:                 boolean
  feature_exams:                boolean
  feature_timetable:            boolean
  feature_resources:            boolean
  feature_announcements:        boolean
  seo_title:                    string | null
  seo_description:              string | null
  og_image_url:                 string | null
  maintenance_mode:             boolean
  maintenance_message:          string | null
  onboarding_completed:         boolean
  onboarding_step:              number
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const TABS = [
  { id: 'branding',    label: '🎨 Branding' },
  { id: 'contact',     label: '📍 Contact & Social' },
  { id: 'landing',     label: '🌐 Landing Page' },
  { id: 'admissions',  label: '📋 Admissions' },
  { id: 'academic',    label: '🎓 Academic' },
  { id: 'features',    label: '🔧 Features' },
  { id: 'seo',         label: '🔍 SEO & Advanced' },
  { id: 'system',      label: '⚙️ System' },
] as const

type TabId = typeof TABS[number]['id']

// ─── UI helpers ───────────────────────────────────────────────────────────────

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-100 px-6 py-4">
        <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
        {hint && <p className="mt-0.5 text-xs text-gray-400">{hint}</p>}
      </div>
      <div className="px-6 py-5 space-y-4">{children}</div>
    </section>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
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

const codeCls =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-xs font-mono resize-y ' +
  'focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-50 disabled:text-gray-400 bg-gray-900 text-green-400'

function Toggle({ label, checked, onChange, disabled }: {
  label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean
}) {
  return (
    <label className="flex items-center gap-3 cursor-pointer select-none">
      <button
        type="button" role="switch" aria-checked={checked} disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent
          transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500
          disabled:opacity-50 ${checked ? 'bg-indigo-600' : 'bg-gray-200'}`}
      >
        <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow
          transition-transform duration-200 ${checked ? 'translate-x-4' : 'translate-x-0'}`} />
      </button>
      <span className="text-sm text-gray-700">{label}</span>
    </label>
  )
}

function ColorField({ label, hint, colorKey, textKey, str, setStr, canEdit }: {
  label: string; hint?: string
  colorKey: keyof TenantSettings; textKey: keyof TenantSettings
  str: (k: keyof TenantSettings) => string
  setStr: (k: keyof TenantSettings, v: string) => void
  canEdit: boolean
}) {
  return (
    <Field label={label} hint={hint}>
      <div className="flex items-center gap-3">
        <input
          type="color" value={str(colorKey) || '#000000'} disabled={!canEdit}
          onChange={e => setStr(colorKey, e.target.value)}
          className="h-9 w-14 rounded border border-gray-300 cursor-pointer disabled:opacity-50"
        />
        <input
          className={inputCls} type="text" value={str(textKey)}
          placeholder="#000000" disabled={!canEdit}
          onChange={e => setStr(textKey, e.target.value)}
        />
      </div>
    </Field>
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
  const [activeTab, setActiveTab] = useState<TabId>('branding')
  const toastTimer                = useRef<ReturnType<typeof setTimeout> | null>(null)

  const canEdit = !!myPerms?.can_edit_branding

  // ── Fetch ──────────────────────────────────────────────────────────────────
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

  // ── Toast ──────────────────────────────────────────────────────────────────
  function showToast(msg: string, ok = true) {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ msg, ok })
    toastTimer.current = setTimeout(() => setToast(null), 4000)
  }

  // ── Field helpers ──────────────────────────────────────────────────────────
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

  function num(key: keyof TenantSettings): number {
    const val = key in draft
      ? (draft[key] as number | undefined)
      : (settings?.[key] as number | undefined)
    return val ?? 0
  }

  function arr(key: keyof TenantSettings): string[] {
    const val = key in draft
      ? (draft[key] as string[] | undefined)
      : (settings?.[key] as string[] | undefined)
    return val ?? []
  }

  function json(key: keyof TenantSettings): string {
    const val = key in draft ? draft[key] : settings?.[key]
    if (!val) return '[]'
    if (typeof val === 'string') return val
    try { return JSON.stringify(val, null, 2) } catch { return '[]' }
  }

  function setStr(key: keyof TenantSettings, value: string) {
    setDraft(d => ({ ...d, [key]: value === '' ? null : value }))
    setDirty(true)
  }

  function setBool(key: keyof TenantSettings, value: boolean) {
    setDraft(d => ({ ...d, [key]: value }))
    setDirty(true)
  }

  function setArr(key: keyof TenantSettings, value: string[]) {
    setDraft(d => ({ ...d, [key]: value }))
    setDirty(true)
  }

  function setJson(key: keyof TenantSettings, value: string) {
    try {
      const parsed = JSON.parse(value)
      setDraft(d => ({ ...d, [key]: parsed }))
    } catch {
      // keep as string so user can keep typing
      setDraft(d => ({ ...d, [key]: value }))
    }
    setDirty(true)
  }

  function toggleDay(day: string) {
    const current = arr('working_days')
    const next = current.includes(day)
      ? current.filter(d => d !== day)
      : [...current, day]
    setArr('working_days', next)
  }

  // ── Save ───────────────────────────────────────────────────────────────────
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

  // ── Guards ─────────────────────────────────────────────────────────────────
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

  const admissionStatus = bool('admission_open') && bool('show_admission_form')
    ? 'live'
    : bool('show_admission_form') && !bool('admission_open')
    ? 'form-visible'
    : 'hidden'

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Institute Settings</h1>
          <p className="mt-1 text-sm text-gray-500">
            Configure branding, features, admission controls, and portal behaviour.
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
              disabled:opacity-50 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {saving ? 'Saving…' : dirty ? '💾 Save Changes' : 'Saved'}
          </button>
        </div>
      </div>

      {/* Permission notice */}
      {!canEdit && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          ⚠️ You have read-only access. Contact a superadmin to request edit access.
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 rounded-xl px-5 py-3 text-sm font-medium
          shadow-xl ${toast.ok ? 'bg-emerald-600' : 'bg-red-600'} text-white`}>
          {toast.msg}
        </div>
      )}

      {/* Tab Bar */}
      <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl bg-gray-100 p-1">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition-all whitespace-nowrap
              ${activeTab === tab.id
                ? 'bg-white text-indigo-700 shadow-sm font-semibold'
                : 'text-gray-500 hover:text-gray-700'}`}
          >
            {tab.label}
            {tab.id === 'admissions' && (
              <span className={`ml-1.5 inline-block h-1.5 w-1.5 rounded-full ${
                admissionStatus === 'live' ? 'bg-green-500' :
                admissionStatus === 'form-visible' ? 'bg-amber-400' : 'bg-red-400'
              }`} />
            )}
          </button>
        ))}
      </div>

      {/* ── TAB: BRANDING ─────────────────────────────────────────────────── */}
      {activeTab === 'branding' && (
        <div className="space-y-6">
          <Section title="🏛️ Institute Identity">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Institute Name *">
                <input className={inputCls} type="text" value={str('name')} disabled={!canEdit}
                  onChange={e => setStr('name', e.target.value)} />
              </Field>
              <Field label="Tagline">
                <input className={inputCls} type="text" value={str('tagline')}
                  placeholder="e.g. Shaping Future Engineers" disabled={!canEdit}
                  onChange={e => setStr('tagline', e.target.value)} />
              </Field>
              <Field label="Logo URL" hint="Public URL to your institute logo image.">
                <input className={inputCls} type="url" value={str('logo_url')}
                  placeholder="https://" disabled={!canEdit}
                  onChange={e => setStr('logo_url', e.target.value)} />
              </Field>
              <Field label="Favicon URL" hint="Small icon shown in browser tabs.">
                <input className={inputCls} type="url" value={str('favicon_url')}
                  placeholder="https://" disabled={!canEdit}
                  onChange={e => setStr('favicon_url', e.target.value)} />
              </Field>
            </div>
          </Section>

          <Section title="🎨 Brand Colours">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ColorField label="Primary Colour" hint="Buttons, links, highlights."
                colorKey="primary_color" textKey="primary_color"
                str={str} setStr={setStr} canEdit={canEdit} />
              <ColorField label="Secondary Colour"
                colorKey="secondary_color" textKey="secondary_color"
                str={str} setStr={setStr} canEdit={canEdit} />
              <ColorField label="Accent Colour" hint="CTAs, badges, call-to-action buttons."
                colorKey="accent_color" textKey="accent_color"
                str={str} setStr={setStr} canEdit={canEdit} />
              <ColorField label="Text Colour" hint="Body text colour."
                colorKey="text_color" textKey="text_color"
                str={str} setStr={setStr} canEdit={canEdit} />
              <ColorField label="Background Colour" hint="Page background."
                colorKey="background_color" textKey="background_color"
                str={str} setStr={setStr} canEdit={canEdit} />
            </div>
          </Section>

          <Section title="💻 Custom CSS" hint="Advanced: inject custom styles. Applies globally.">
            <Field label="Custom CSS" hint="Power-user feature. Be careful with selectors.">
              <textarea rows={8} className={codeCls} value={str('custom_css')} disabled={!canEdit}
                placeholder="/* e.g. */\n.btn-primary { border-radius: 999px; }"
                onChange={e => setStr('custom_css', e.target.value)} />
            </Field>
          </Section>
        </div>
      )}

      {/* ── TAB: CONTACT & SOCIAL ─────────────────────────────────────────── */}
      {activeTab === 'contact' && (
        <div className="space-y-6">
          <Section title="📍 Primary Contact">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Address">
                <input className={inputCls} type="text" value={str('address')} disabled={!canEdit}
                  onChange={e => setStr('address', e.target.value)} />
              </Field>
              <Field label="Internal Phone">
                <input className={inputCls} type="tel" value={str('phone')} disabled={!canEdit}
                  onChange={e => setStr('phone', e.target.value)} />
              </Field>
              <Field label="Internal Email">
                <input className={inputCls} type="email" value={str('email')} disabled={!canEdit}
                  onChange={e => setStr('email', e.target.value)} />
              </Field>
              <Field label="Website">
                <input className={inputCls} type="url" value={str('website')} disabled={!canEdit}
                  placeholder="https://" onChange={e => setStr('website', e.target.value)} />
              </Field>
            </div>
          </Section>

          <Section title="🌐 Public / Landing Page Contact" hint="Shown to visitors on the public website.">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Public Phone" hint="Shown in the public contact section.">
                <input className={inputCls} type="tel" value={str('contact_phone')} disabled={!canEdit}
                  onChange={e => setStr('contact_phone', e.target.value)} />
              </Field>
              <Field label="Public Email" hint="Shown in the public contact section.">
                <input className={inputCls} type="email" value={str('contact_email')} disabled={!canEdit}
                  onChange={e => setStr('contact_email', e.target.value)} />
              </Field>
            </div>
          </Section>

          <Section title="🔗 Social Links">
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

          <Section title="📝 Footer">
            <Field label="Footer Text">
              <input className={inputCls} type="text" value={str('footer_text')} disabled={!canEdit}
                placeholder="© 2026 Your Institute. All rights reserved."
                onChange={e => setStr('footer_text', e.target.value)} />
            </Field>
            <Field label="About Text" hint="Short description shown on the public landing page.">
              <textarea rows={3} className={textareaCls} value={str('about_text')} disabled={!canEdit}
                onChange={e => setStr('about_text', e.target.value)} />
            </Field>
          </Section>
        </div>
      )}

      {/* ── TAB: LANDING PAGE ────────────────────────────────────────────── */}
      {activeTab === 'landing' && (
        <div className="space-y-6">
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
            💡 This tab controls your public landing page (<code className="font-mono">/</code>). The Website CMS editor handles About, FAQ, and Contact page content.
          </div>

          <Section title="🌐 Page Visibility">
            <Toggle label="Landing page enabled (public homepage visible)"
              checked={bool('landing_page_enabled')}
              onChange={v => setBool('landing_page_enabled', v)} disabled={!canEdit} />
          </Section>

          <Section title="🦸 Hero Section">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Hero Title">
                <input className={inputCls} type="text" value={str('landing_hero_title')} disabled={!canEdit}
                  placeholder="Preparing Tomorrow's Leaders"
                  onChange={e => setStr('landing_hero_title', e.target.value)} />
              </Field>
              <Field label="Hero Subtitle">
                <input className={inputCls} type="text" value={str('landing_hero_subtitle')} disabled={!canEdit}
                  placeholder="Expert coaching for JEE · NEET · Boards"
                  onChange={e => setStr('landing_hero_subtitle', e.target.value)} />
              </Field>
              <Field label="CTA Button Text" hint="Text on the primary hero button.">
                <input className={inputCls} type="text" value={str('landing_hero_cta_text')} disabled={!canEdit}
                  placeholder="Student Portal"
                  onChange={e => setStr('landing_hero_cta_text', e.target.value)} />
              </Field>
            </div>
          </Section>

          <Section title="✨ Features JSON" hint="Array of feature cards shown on the landing page.">
            <Field label="Features JSON" hint='Array of objects: [{"icon":"📚","title":"...","desc":"..."}]'>
              <textarea rows={8} className={textareaCls} value={json('landing_features_json')} disabled={!canEdit}
                onChange={e => setJson('landing_features_json', e.target.value)} />
            </Field>
          </Section>

          <Section title="💬 Testimonials JSON" hint="Array of testimonials shown on the landing page.">
            <Field label="Testimonials JSON" hint='Array of objects: [{"name":"...","text":"...","batch":"..."}]'>
              <textarea rows={8} className={textareaCls} value={json('testimonials_json')} disabled={!canEdit}
                onChange={e => setJson('testimonials_json', e.target.value)} />
            </Field>
          </Section>

          <Section title="🎓 Student Portal (on Landing Page)">
            <Field label="Login Page Message">
              <input className={inputCls} type="text" value={str('student_login_message')} disabled={!canEdit}
                placeholder="Welcome back! Please login to continue."
                onChange={e => setStr('student_login_message', e.target.value)} />
            </Field>
            <Field label="Portal Notice" hint="Shown as a banner inside the student dashboard.">
              <textarea rows={2} className={textareaCls} value={str('student_portal_notice')} disabled={!canEdit}
                placeholder="e.g. Exams begin on 20 May. Download admit cards from Results."
                onChange={e => setStr('student_portal_notice', e.target.value)} />
            </Field>
            <Field label="Marquee / Scrolling Text" hint="Ticker displayed at the top of the portal.">
              <input className={inputCls} type="text" value={str('marquee_text')} disabled={!canEdit}
                onChange={e => setStr('marquee_text', e.target.value)} />
            </Field>
            <Toggle label="Enable scrolling marquee"
              checked={bool('marquee_enabled')}
              onChange={v => setBool('marquee_enabled', v)} disabled={!canEdit} />
            <Field label="Results Visibility">
              <select className={inputCls} value={str('results_visibility')} disabled={!canEdit}
                onChange={e => setStr('results_visibility', e.target.value)}>
                <option value="students-only">Students only</option>
                <option value="public">Public</option>
                <option value="admins-only">Admins only</option>
              </select>
            </Field>
            <Toggle label="Allow students to self-register (open enrolment)"
              checked={bool('allow_student_self_register')}
              onChange={v => setBool('allow_student_self_register', v)} disabled={!canEdit} />
          </Section>
        </div>
      )}

      {/* ── TAB: ADMISSIONS ──────────────────────────────────────────────── */}
      {activeTab === 'admissions' && (
        <div className="space-y-6">
          {/* Live status badge */}
          <div className={`rounded-lg border px-4 py-3 text-sm font-medium flex items-center gap-2 ${
            admissionStatus === 'live'
              ? 'border-green-200 bg-green-50 text-green-800'
              : admissionStatus === 'form-visible'
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}>
            <span className={`h-2 w-2 rounded-full ${
              admissionStatus === 'live' ? 'bg-green-500 animate-pulse' :
              admissionStatus === 'form-visible' ? 'bg-amber-400' : 'bg-red-400'
            }`} />
            {admissionStatus === 'live' && 'Admissions are OPEN — form is live and accepting enquiries.'}
            {admissionStatus === 'form-visible' && 'Form is visible on the website but Admissions are marked closed.'}
            {admissionStatus === 'hidden' && 'Admissions form is hidden. Visitors see the closed message.'}
          </div>

          <Section title="🎚️ Admission Controls">
            <div className="space-y-3">
              <Toggle label="Admissions Open (global switch)"
                checked={bool('admission_open')}
                onChange={v => setBool('admission_open', v)} disabled={!canEdit} />
              <Toggle label="Show 'Apply Now' button on website"
                checked={bool('show_admission_form')}
                onChange={v => setBool('show_admission_form', v)} disabled={!canEdit} />
            </div>
          </Section>

          <Section title="📅 Admission Window">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Admission Deadline" hint="Leave blank for no deadline. Auto-closes when date passes.">
                <input className={inputCls} type="date" value={str('admission_deadline')} disabled={!canEdit}
                  onChange={e => setStr('admission_deadline', e.target.value)} />
              </Field>
              <Field label="Admission Form URL" hint="Link to Google Form, Typeform, etc. If blank, uses built-in enquiry form.">
                <input className={inputCls} type="url" value={str('admission_form_url')} disabled={!canEdit}
                  placeholder="https://forms.google.com/" onChange={e => setStr('admission_form_url', e.target.value)} />
              </Field>
            </div>
            <Field label="Admission Note" hint="Shown inside the enquiry form as a banner.">
              <input className={inputCls} type="text" value={str('admission_note')} disabled={!canEdit}
                placeholder="e.g. Scholarship test required before enrolment."
                onChange={e => setStr('admission_note', e.target.value)} />
            </Field>
            <Field label="Admission Closed Message" hint="Shown on the website when admissions are off or the form is hidden.">
              <textarea rows={2} className={textareaCls} value={str('admission_closed_message')} disabled={!canEdit}
                placeholder="Admissions are currently closed. Please check back later."
                onChange={e => setStr('admission_closed_message', e.target.value)} />
            </Field>
          </Section>

          <p className="text-xs text-gray-400 pt-1 border-t border-gray-100">
            Per-batch admission controls (open/close individual batches, set seats, waitlist) are managed in{' '}
            <strong>Batches → Edit batch</strong>.
          </p>
        </div>
      )}

      {/* ── TAB: ACADEMIC ─────────────────────────────────────────────────── */}
      {activeTab === 'academic' && (
        <div className="space-y-6">
          <Section title="📅 Academic Configuration">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Academic Year" hint="Displayed throughout the platform.">
                <input className={inputCls} type="text" value={str('academic_year')} disabled={!canEdit}
                  placeholder="2025-26" onChange={e => setStr('academic_year', e.target.value)} />
              </Field>
              <Field label="Timezone" hint="Used for dates and timestamps.">
                <input className={inputCls} type="text" value={str('timezone')} disabled={!canEdit}
                  placeholder="Asia/Kolkata" onChange={e => setStr('timezone', e.target.value)} />
              </Field>
              <Field label="Date Format">
                <select className={inputCls} value={str('date_format')} disabled={!canEdit}
                  onChange={e => setStr('date_format', e.target.value)}>
                  <option value="DD/MM/YYYY">DD/MM/YYYY (India default)</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY (US)</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD (ISO 8601)</option>
                  <option value="DD-MM-YYYY">DD-MM-YYYY</option>
                  <option value="D MMM YYYY">D MMM YYYY (e.g. 1 Jan 2026)</option>
                </select>
              </Field>
              <Field label="Language" hint="Foundation for future internationalisation.">
                <select className={inputCls} value={str('language')} disabled={!canEdit}
                  onChange={e => setStr('language', e.target.value)}>
                  <option value="en">English</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                  <option value="mr">Marathi (मराठी)</option>
                  <option value="gu">Gujarati (ગુજરાતી)</option>
                  <option value="ta">Tamil (தமிழ்)</option>
                  <option value="te">Telugu (తెలుగు)</option>
                  <option value="bn">Bengali (বাংলা)</option>
                </select>
              </Field>
            </div>
          </Section>

          <Section title="💰 Fee Configuration">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Fee Currency">
                <select className={inputCls} value={str('fee_currency')} disabled={!canEdit}
                  onChange={e => {
                    const map: Record<string, string> = { INR: '₹', USD: '$', EUR: '€', GBP: '£', AED: 'د.إ' }
                    setStr('fee_currency', e.target.value)
                    setStr('fee_currency_symbol', map[e.target.value] ?? '')
                  }}>
                  <option value="INR">INR — Indian Rupee</option>
                  <option value="USD">USD — US Dollar</option>
                  <option value="EUR">EUR — Euro</option>
                  <option value="GBP">GBP — British Pound</option>
                  <option value="AED">AED — UAE Dirham</option>
                </select>
              </Field>
              <Field label="Currency Symbol" hint="Auto-filled when you choose a currency above.">
                <input className={inputCls} type="text" value={str('fee_currency_symbol')} disabled={!canEdit}
                  placeholder="₹" onChange={e => setStr('fee_currency_symbol', e.target.value)} />
              </Field>
            </div>
          </Section>

          <Section title="📆 Working Days">
            <Field label="Select working days" hint="Used for timetable filtering and attendance.">
              <div className="flex flex-wrap gap-2 pt-1">
                {DAYS.map(day => {
                  const active = arr('working_days').includes(day)
                  return (
                    <button
                      key={day}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleDay(day)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                        active
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'bg-white border-gray-300 text-gray-500 hover:border-indigo-400'
                      } disabled:opacity-50`}
                    >
                      {day}
                    </button>
                  )
                })}
              </div>
            </Field>
          </Section>
        </div>
      )}

      {/* ── TAB: FEATURES ────────────────────────────────────────────────── */}
      {activeTab === 'features' && (
        <div className="space-y-6">
          <Section
            title="🔧 Feature Flags"
            hint="Disabling a feature hides it from both the admin dashboard and student portal."
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {([
                ['feature_attendance',    '📋 Attendance'],
                ['feature_fees',          '💰 Fees & Payments'],
                ['feature_exams',         '📝 Exams & Results'],
                ['feature_timetable',     '🗓️ Timetable'],
                ['feature_resources',     '📂 Resources'],
                ['feature_announcements', '📣 Announcements'],
              ] as [keyof TenantSettings, string][]).map(([key, label]) => (
                <div key={key} className="rounded-lg border border-gray-200 px-4 py-3">
                  <Toggle
                    label={label}
                    checked={bool(key)}
                    onChange={v => setBool(key, v)}
                    disabled={!canEdit}
                  />
                </div>
              ))}
            </div>
          </Section>
        </div>
      )}

      {/* ── TAB: SEO & ADVANCED ─────────────────────────────────────────── */}
      {activeTab === 'seo' && (
        <div className="space-y-6">
          <Section title="🔍 SEO Settings">
            <div className="grid grid-cols-1 gap-4">
              <Field label="SEO Title" hint="Browser tab title and Google search result title.">
                <input className={inputCls} type="text" value={str('seo_title')} disabled={!canEdit}
                  placeholder="Bansal Classes — Expert Coaching for JEE · NEET"
                  onChange={e => setStr('seo_title', e.target.value)} />
                <p className="mt-1 text-xs text-gray-400">
                  {str('seo_title').length}/60 characters (recommended max: 60)
                </p>
              </Field>
              <Field label="SEO Description" hint="Shown under your site title in Google results.">
                <textarea rows={3} className={textareaCls} value={str('seo_description')} disabled={!canEdit}
                  placeholder="Expert coaching institute for JEE, NEET, and board examinations..."
                  onChange={e => setStr('seo_description', e.target.value)} />
                <p className="mt-1 text-xs text-gray-400">
                  {str('seo_description').length}/160 characters (recommended max: 160)
                </p>
              </Field>
              <Field label="OG / Social Share Image URL" hint="Image shown when your link is shared on WhatsApp, Twitter, etc.">
                <input className={inputCls} type="url" value={str('og_image_url')} disabled={!canEdit}
                  placeholder="https://" onChange={e => setStr('og_image_url', e.target.value)} />
              </Field>
            </div>

            {/* Live Google preview */}
            {(str('seo_title') || str('seo_description')) && (
              <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
                <p className="text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">Google Preview</p>
                <div className="text-blue-600 text-base font-medium">
                  {str('seo_title') || str('name')}
                </div>
                <div className="text-green-700 text-xs">
                  https://your-institute.app
                </div>
                <div className="text-gray-600 text-sm mt-0.5">
                  {str('seo_description') || 'No description set.'}
                </div>
              </div>
            )}
          </Section>
        </div>
      )}

      {/* ── TAB: SYSTEM ──────────────────────────────────────────────────── */}
      {activeTab === 'system' && (
        <div className="space-y-6">
          <Section title="🚧 Maintenance Mode">
            <Toggle label="Enable maintenance mode (hides portal from students)"
              checked={bool('maintenance_mode')}
              onChange={v => setBool('maintenance_mode', v)} disabled={!canEdit} />
            <Field label="Maintenance Message" hint="Shown to users when maintenance mode is on.">
              <textarea rows={2} className={textareaCls} value={str('maintenance_message')} disabled={!canEdit}
                onChange={e => setStr('maintenance_message', e.target.value)} />
            </Field>
          </Section>

          <Section title="📊 Onboarding Status">
            <div className="rounded-lg border border-gray-200 bg-gray-50 px-5 py-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">Onboarding Completed</span>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                  settings.onboarding_completed
                    ? 'bg-green-100 text-green-700'
                    : 'bg-amber-100 text-amber-700'
                }`}>
                  {settings.onboarding_completed ? '✓ Completed' : '⏳ In progress'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Current Step</span>
                <span className="text-sm font-mono text-gray-600">{num('onboarding_step')}</span>
              </div>
            </div>
          </Section>
        </div>
      )}

    </div>
  )
}
