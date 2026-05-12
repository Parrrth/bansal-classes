'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()

// ── Shared style tokens ──────────────────────────────────────────────────────
const INPUT        = 'w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 transition bg-white text-gray-900 placeholder:text-gray-400'
const LABEL        = 'block text-sm font-medium text-gray-700 mb-1'
const TOGGLE_BASE  = 'relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 flex-shrink-0'
const HINT         = 'text-xs text-gray-400 mt-1'

const TABS = [
  { id: 'identity',  label: 'Identity',       icon: '🏫' },
  { id: 'branding',  label: 'Branding',        icon: '🎨' },
  { id: 'portal',    label: 'Student Portal',  icon: '📣' },
  { id: 'landing',   label: 'Landing Page',    icon: '🌐' },
  { id: 'academic',  label: 'Academic',        icon: '📅' },
  { id: 'features',  label: 'Features',        icon: '🔧' },
  { id: 'system',    label: 'System',          icon: '⚙️' },
] as const

type TabId = typeof TABS[number]['id']
type Settings = Record<string, any>

const WORKING_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const CURRENCIES = [
  { code: 'INR', symbol: '₹',   label: 'Indian Rupee (₹)' },
  { code: 'USD', symbol: '$',   label: 'US Dollar ($)' },
  { code: 'GBP', symbol: '£',   label: 'British Pound (£)' },
  { code: 'AED', symbol: 'د.إ', label: 'UAE Dirham (د.إ)' },
  { code: 'SGD', symbol: 'S$',  label: 'Singapore Dollar (S$)' },
]
const TIMEZONES = [
  { value: 'Asia/Kolkata',        label: 'India — IST (UTC+5:30)' },
  { value: 'Asia/Dubai',          label: 'UAE — GST (UTC+4)' },
  { value: 'Asia/Singapore',      label: 'Singapore — SGT (UTC+8)' },
  { value: 'Europe/London',       label: 'UK — GMT/BST' },
  { value: 'America/New_York',    label: 'US Eastern — EST/EDT' },
  { value: 'America/Los_Angeles', label: 'US Pacific — PST/PDT' },
]
const RESULTS_VISIBILITY = [
  { value: 'students-only', label: 'Students Only (default)' },
  { value: 'public',        label: 'Public — anyone can view' },
  { value: 'disabled',      label: 'Disabled — hide results entirely' },
]

// ── Sub-components ────────────────────────────────────────────────────────────
function Card({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/60">
        <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
        {desc && <p className="text-xs text-gray-500 mt-0.5">{desc}</p>}
      </div>
      <div className="px-5 py-4 space-y-4">{children}</div>
    </div>
  )
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{children}</div>
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className={LABEL}>{label}</label>
      {children}
      {hint && <p className={HINT}>{hint}</p>}
    </div>
  )
}

function Toggle({ checked, onChange, label, desc }: { checked: boolean; onChange: (v: boolean) => void; label: string; desc?: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <div className="min-w-0">
        <p className="text-sm font-medium text-gray-800">{label}</p>
        {desc && <p className="text-xs text-gray-500 mt-0.5">{desc}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`${TOGGLE_BASE} ${checked ? 'bg-teal-600' : 'bg-gray-300'}`}
      >
        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition ${checked ? 'translate-x-4' : 'translate-x-1'}`} />
      </button>
    </div>
  )
}

function FeatureCard({
  icon, title, desc, checked, onChange
}: { icon: string; title: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className={`flex items-start gap-4 p-4 rounded-xl border-2 transition cursor-pointer ${
      checked ? 'border-teal-500 bg-teal-50/60' : 'border-gray-200 bg-white hover:border-gray-300'
    }`}
      onClick={() => onChange(!checked)}
    >
      <div className={`h-10 w-10 rounded-lg flex items-center justify-center text-xl flex-shrink-0 transition ${
        checked ? 'bg-teal-100' : 'bg-gray-100'
      }`}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-900">{title}</p>
        <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{desc}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={e => { e.stopPropagation(); onChange(!checked) }}
        className={`${TOGGLE_BASE} mt-0.5 ${checked ? 'bg-teal-600' : 'bg-gray-300'}`}
      >
        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition ${checked ? 'translate-x-4' : 'translate-x-1'}`} />
      </button>
    </div>
  )
}

function SaveBar({ saving, saved, error, uploading }: { saving: boolean; saved: boolean; error: string; uploading?: boolean }) {
  return (
    <div className="sticky bottom-0 -mx-0 bg-white border-t border-gray-200 px-5 py-3 flex items-center justify-between gap-4 rounded-b-xl shadow-md">
      <div className="min-h-[20px]">
        {error && <p className="text-xs text-red-600 font-medium">⚠ {error}</p>}
        {saved && !error && <p className="text-xs text-teal-600 font-medium">✓ Saved successfully</p>}
      </div>
      <button
        type="submit"
        disabled={saving || uploading}
        className="flex items-center gap-2 px-5 py-2 bg-teal-600 text-white text-sm font-semibold rounded-lg hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed transition"
      >
        {saving || uploading ? (
          <><span className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin inline-block" />
          {uploading ? 'Uploading…' : 'Saving…'}</>
        ) : 'Save Changes'}
      </button>
    </div>
  )
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { refreshConfig } = useGlobalConfig()

  const [activeTab,   setActiveTab]   = useState<TabId>('identity')
  const [form,        setForm]        = useState<Settings>({})
  const [settingsId,  setSettingsId]  = useState<string | null>(null)
  const [loading,     setLoading]     = useState(true)
  const [saving,      setSaving]      = useState(false)
  const [saved,       setSaved]       = useState(false)
  const [error,       setError]       = useState('')
  const [showCss,     setShowCss]     = useState(false)
  const [showReset,   setShowReset]   = useState(false)

  // Logo
  const [logoFile,     setLogoFile]     = useState<File | null>(null)
  const [logoPreview,  setLogoPreview]  = useState<string | null>(null)
  const [logoUploading, setLogoUploading] = useState(false)

  // Favicon
  const [faviconFile,     setFaviconFile]     = useState<File | null>(null)
  const [faviconPreview,  setFaviconPreview]  = useState<string | null>(null)
  const [faviconUploading, setFaviconUploading] = useState(false)

  useEffect(() => {
    supabase.from('tenant_settings').select('*').maybeSingle().then(({ data }) => {
      if (data) {
        setForm({
          ...data,
          working_days:            data.working_days            ?? ['Mon','Tue','Wed','Thu','Fri','Sat'],
          fee_currency:            data.fee_currency            ?? 'INR',
          fee_currency_symbol:     data.fee_currency_symbol     ?? '₹',
          feature_timetable:       data.feature_timetable       ?? true,
          feature_exams:           data.feature_exams           ?? true,
          feature_resources:       data.feature_resources       ?? true,
          feature_announcements:   data.feature_announcements   ?? true,
          feature_attendance:      data.feature_attendance      ?? true,
          feature_fees:            data.feature_fees            ?? true,
          landing_page_enabled:    data.landing_page_enabled    ?? true,
          admission_open:          data.admission_open          ?? false,
          marquee_enabled:         data.marquee_enabled         ?? false,
          maintenance_mode:        data.maintenance_mode        ?? false,
          allow_student_self_register: data.allow_student_self_register ?? false,
          results_visibility:      data.results_visibility      ?? 'students-only',
          primary_color:           data.primary_color           ?? '#01696f',
          secondary_color:         data.secondary_color         ?? '#059669',
        })
        setSettingsId(data.id)
        if (data.custom_css) setShowCss(true)
      }
      setLoading(false)
    })
  }, [])

  function set(k: string, v: unknown) { setForm(p => ({ ...p, [k]: v })) }

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return
    setLogoFile(f); setLogoPreview(URL.createObjectURL(f))
  }
  function handleFaviconChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return
    setFaviconFile(f); setFaviconPreview(URL.createObjectURL(f))
  }

  // FIX: uploadFile no longer manages uploading state internally —
  // caller controls it so state is accurate and no re-upload occurs on repeat saves.
  async function uploadFile(file: File, path: string): Promise<string | null> {
    const { error: upErr } = await supabase.storage
      .from('institute-assets')
      .upload(path, file, { upsert: true })
    if (upErr) { setError('Upload failed: ' + upErr.message); return null }
    return supabase.storage.from('institute-assets').getPublicUrl(path).data.publicUrl
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    // FIX 1: Guard against double-submit / re-upload on rapid clicks
    if (saving) return
    setSaving(true); setError(''); setSaved(false)

    let logoUrl    = form.logo_url    ?? null
    let faviconUrl = form.favicon_url ?? null

    try {
      if (logoFile) {
        setLogoUploading(true)
        const ext = logoFile.name.split('.').pop()
        const url = await uploadFile(logoFile, `logos/institute-logo.${ext}`)
        setLogoUploading(false)
        if (!url) return
        logoUrl = url
        // FIX 2: Clear file state immediately after upload so re-saving
        // doesn't re-upload the same file again
        setLogoFile(null); setLogoPreview(null)
      }
      if (faviconFile) {
        setFaviconUploading(true)
        const ext = faviconFile.name.split('.').pop()
        const url = await uploadFile(faviconFile, `favicons/favicon.${ext}`)
        setFaviconUploading(false)
        if (!url) return
        faviconUrl = url
        // FIX 2: Same for favicon
        setFaviconFile(null); setFaviconPreview(null)
      }

      const currency = CURRENCIES.find(c => c.code === form.fee_currency)

      const payload: Settings = {
        // Identity
        name:               form.name?.trim()    || 'My Institute',
        slug:               form.slug?.trim()    || null,
        tagline:            form.tagline?.trim() || null,
        logo_url:           logoUrl,
        favicon_url:        faviconUrl,
        about_text:         form.about_text?.trim() || null,
        // Contact
        address:            form.address?.trim()  || null,
        phone:              form.phone?.trim()    || null,
        email:              form.email?.trim()    || null,
        website:            form.website?.trim()  || null,
        footer_text:        form.footer_text?.trim() || null,
        // Social
        instagram_url:      form.instagram_url?.trim()  || null,
        youtube_url:        form.youtube_url?.trim()     || null,
        facebook_url:       form.facebook_url?.trim()    || null,
        whatsapp_number:    form.whatsapp_number?.trim() || null,
        // Branding
        primary_color:      form.primary_color   || '#01696f',
        secondary_color:    form.secondary_color || '#059669',
        custom_css:         showCss ? (form.custom_css?.trim() || null) : null,
        // Student Portal
        student_login_message:    form.student_login_message?.trim()    || null,
        student_portal_notice:    form.student_portal_notice?.trim()    || null,
        marquee_text:             form.marquee_text?.trim()             || null,
        marquee_enabled:          form.marquee_enabled   ?? false,
        admission_open:           form.admission_open    ?? false,
        admission_form_url:       form.admission_form_url?.trim()       || null,
        results_visibility:       form.results_visibility               || 'students-only',
        // Landing Page
        landing_page_enabled:     form.landing_page_enabled ?? true,
        landing_hero_title:       form.landing_hero_title?.trim()       || null,
        landing_hero_subtitle:    form.landing_hero_subtitle?.trim()    || null,
        landing_hero_cta_text:    form.landing_hero_cta_text?.trim()    || null,
        // Academic
        academic_year:       form.academic_year?.trim() || null,
        timezone:            form.timezone        || 'Asia/Kolkata',
        working_days:        form.working_days    || ['Mon','Tue','Wed','Thu','Fri','Sat'],
        fee_currency:        form.fee_currency    || 'INR',
        fee_currency_symbol: currency?.symbol    || form.fee_currency_symbol || '₹',
        allow_student_self_register: form.allow_student_self_register ?? false,
        // Features
        feature_timetable:       form.feature_timetable      ?? true,
        feature_exams:           form.feature_exams           ?? true,
        feature_resources:       form.feature_resources       ?? true,
        feature_announcements:   form.feature_announcements   ?? true,
        feature_attendance:      form.feature_attendance      ?? true,
        feature_fees:            form.feature_fees            ?? true,
        // System
        maintenance_mode:        form.maintenance_mode        ?? false,
        maintenance_message:     form.maintenance_message?.trim() || null,
      }

      const { error: saveErr } = settingsId
        ? await supabase.from('tenant_settings').update(payload).eq('id', settingsId)
        : await supabase.from('tenant_settings').insert(payload)

      if (saveErr) { setError(saveErr.message); return }

      if (logoUrl)    set('logo_url', logoUrl)
      if (faviconUrl) set('favicon_url', faviconUrl)

      await refreshConfig()
      setSaved(true)
      setTimeout(() => setSaved(false), 4000)
    } catch (err: any) {
      // FIX 3: Catch unexpected errors so spinner doesn't run forever
      setError(err?.message ?? 'An unexpected error occurred. Please try again.')
    } finally {
      // FIX 3: Always stop the spinner — no matter what path we took above
      setSaving(false)
      setLogoUploading(false)
      setFaviconUploading(false)
    }
  }

  function toggleWorkingDay(day: string) {
    const current: string[] = form.working_days ?? []
    set('working_days', current.includes(day) ? current.filter(d => d !== day) : [...current, day])
  }

  async function handleReset() {
    if (!settingsId) return
    setSaving(true)
    await supabase.from('tenant_settings').update({
      primary_color: '#01696f', secondary_color: '#059669', custom_css: null,
      student_login_message: null, student_portal_notice: null, marquee_text: null,
      marquee_enabled: false, maintenance_mode: false, maintenance_message: null,
    }).eq('id', settingsId)
    await refreshConfig()
    window.location.reload()
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-4 animate-pulse">
        <div className="h-7 bg-gray-200 rounded w-40 mb-6" />
        <div className="flex gap-2 flex-wrap mb-6">
          {TABS.map(t => <div key={t.id} className="h-9 w-24 bg-gray-100 rounded-lg" />)}
        </div>
        {[...Array(5)].map((_, i) => <div key={i} className="h-14 bg-gray-100 rounded-lg" />)}
      </div>
    )
  }

  const uploading = logoUploading || faviconUploading

  return (
    <div className="max-w-4xl mx-auto pb-20">

      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">Institute Settings</h1>
        <p className="text-sm text-gray-500 mt-0.5">Full control over branding, content, features and system behaviour.</p>
      </div>

      {/* Tab Nav */}
      <div className="flex gap-1 flex-wrap mb-6 bg-gray-100 p-1 rounded-xl">
        {TABS.map(tab => (
          <button key={tab.id} type="button" onClick={() => { setActiveTab(tab.id); setSaved(false); setError('') }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition
              ${activeTab === tab.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700 hover:bg-white/60'}`}
          >
            <span>{tab.icon}</span>
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      <form onSubmit={handleSave}>

        {/* ══════════════════════════════════════════
            TAB 1 — IDENTITY
        ══════════════════════════════════════════ */}
        {activeTab === 'identity' && (
          <div className="space-y-5">
            <Card title="Institute Identity" desc="Core details shown across the entire app — sidebar, login, landing page.">

              {/* Logo */}
              <div>
                <label className={LABEL}>Institute Logo</label>
                <div className="flex items-center gap-4 flex-wrap">
                  {(logoPreview || form.logo_url) && (
                    <img src={logoPreview ?? form.logo_url} alt="Logo"
                      className="h-16 w-auto max-w-[140px] object-contain border border-gray-200 rounded-xl p-2 bg-white shadow-sm" />
                  )}
                  <div className="space-y-1.5">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition font-medium">
                      🖼️ {logoPreview ? 'Change Logo' : 'Upload Logo'}
                      <input type="file" accept="image/*" onChange={handleLogoChange} className="hidden" />
                    </label>
                    {logoPreview && (
                      <button type="button" onClick={() => { setLogoFile(null); setLogoPreview(null) }}
                        className="block text-xs text-red-500 hover:underline">Remove new logo</button>
                    )}
                    <p className="text-xs text-gray-400">PNG, SVG or WebP · Max 2 MB · Shown in sidebar, login &amp; landing page</p>
                  </div>
                </div>
              </div>

              {/* Favicon */}
              <div>
                <label className={LABEL}>Favicon <span className="font-normal text-gray-400">(browser tab icon)</span></label>
                <div className="flex items-center gap-4 flex-wrap">
                  {(faviconPreview || form.favicon_url) && (
                    <img src={faviconPreview ?? form.favicon_url} alt="Favicon"
                      className="h-8 w-8 object-contain border border-gray-200 rounded-md bg-white" />
                  )}
                  <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition font-medium">
                    📌 {faviconPreview ? 'Change Favicon' : 'Upload Favicon'}
                    <input type="file" accept="image/*" onChange={handleFaviconChange} className="hidden" />
                  </label>
                  {faviconPreview && (
                    <button type="button" onClick={() => { setFaviconFile(null); setFaviconPreview(null) }}
                      className="text-xs text-red-500 hover:underline">Remove</button>
                  )}
                </div>
                <p className="text-xs text-gray-400 mt-1">Square PNG/ICO · 32×32 px or 64×64 px recommended</p>
              </div>

              <Row>
                <Field label="Institute Name *">
                  <input value={form.name ?? ''} onChange={e => set('name', e.target.value)}
                    placeholder="e.g. Bansal Classes" className={INPUT} required />
                </Field>
                <Field label="Tagline" hint="Short line shown below the name.">
                  <input value={form.tagline ?? ''} onChange={e => set('tagline', e.target.value)}
                    placeholder="Your success is our mission" className={INPUT} />
                </Field>
              </Row>

              <Field label="About the Institute" hint="Shown as an 'About Us' section on the public landing page. Leave blank to hide.">
                <textarea value={form.about_text ?? ''} onChange={e => set('about_text', e.target.value)}
                  rows={3} placeholder="A brief description of your institute…" className={INPUT + ' resize-none'} />
              </Field>

              <Field label="URL Slug" hint="Used in internal URLs to identify your institute.">
                <input value={form.slug ?? ''} onChange={e => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                  placeholder="bansal-classes" className={INPUT} />
              </Field>
            </Card>

            <Card title="Contact Information" desc="Displayed in the app footer and on the landing page.">
              <Field label="Address">
                <textarea value={form.address ?? ''} onChange={e => set('address', e.target.value)}
                  rows={2} placeholder="Full address of your institute" className={INPUT + ' resize-none'} />
              </Field>
              <Row>
                <Field label="Phone Number">
                  <input value={form.phone ?? ''} onChange={e => set('phone', e.target.value)}
                    placeholder="+91 99999 00000" className={INPUT} />
                </Field>
                <Field label="Email Address">
                  <input type="email" value={form.email ?? ''} onChange={e => set('email', e.target.value)}
                    placeholder="info@institute.com" className={INPUT} />
                </Field>
              </Row>
              <Row>
                <Field label="Website URL">
                  <input value={form.website ?? ''} onChange={e => set('website', e.target.value)}
                    placeholder="https://yoursite.com" className={INPUT} />
                </Field>
                <Field label="Footer Text" hint="Replaces the default copyright line.">
                  <input value={form.footer_text ?? ''} onChange={e => set('footer_text', e.target.value)}
                    placeholder={`© ${new Date().getFullYear()} My Institute. All rights reserved.`} className={INPUT} />
                </Field>
              </Row>
            </Card>

            <Card title="Social Media" desc="Shown in the landing page footer and student portal. Leave blank to hide any link.">
              <Row>
                <Field label="Instagram">
                  <input value={form.instagram_url ?? ''} onChange={e => set('instagram_url', e.target.value)}
                    placeholder="https://instagram.com/yourpage" className={INPUT} />
                </Field>
                <Field label="YouTube Channel">
                  <input value={form.youtube_url ?? ''} onChange={e => set('youtube_url', e.target.value)}
                    placeholder="https://youtube.com/@yourchannel" className={INPUT} />
                </Field>
              </Row>
              <Row>
                <Field label="Facebook Page">
                  <input value={form.facebook_url ?? ''} onChange={e => set('facebook_url', e.target.value)}
                    placeholder="https://facebook.com/yourpage" className={INPUT} />
                </Field>
                <Field label="WhatsApp Number" hint="Used for chat button. Include country code.">
                  <input value={form.whatsapp_number ?? ''} onChange={e => set('whatsapp_number', e.target.value)}
                    placeholder="+919999900000" className={INPUT} />
                </Field>
              </Row>
            </Card>

            <SaveBar saving={saving} saved={saved} error={error} uploading={uploading} />
          </div>
        )}

        {/* ══════════════════════════════════════════
            TAB 2 — BRANDING
        ══════════════════════════════════════════ */}
        {activeTab === 'branding' && (
          <div className="space-y-5">
            <Card title="Color Scheme" desc="Changes apply instantly across the entire app after saving.">
              <Row>
                <Field label="Primary Color" hint="Buttons, active nav links, hero backgrounds.">
                  <div className="flex items-center gap-2">
                    <input type="color" value={form.primary_color ?? '#01696f'}
                      onChange={e => set('primary_color', e.target.value)}
                      className="h-10 w-14 rounded-lg border border-gray-300 cursor-pointer p-0.5 bg-white" />
                    <input value={form.primary_color ?? '#01696f'} onChange={e => set('primary_color', e.target.value)}
                      placeholder="#01696f" className={INPUT} maxLength={7} />
                  </div>
                  <div className="mt-2 h-8 rounded-lg border border-gray-100 transition-all flex items-center px-3"
                    style={{ background: form.primary_color ?? '#01696f' }}>
                    <span className="text-white text-xs font-medium opacity-90">Primary — buttons &amp; accents</span>
                  </div>
                </Field>
                <Field label="Secondary Color" hint="Student portal accents and active states.">
                  <div className="flex items-center gap-2">
                    <input type="color" value={form.secondary_color ?? '#059669'}
                      onChange={e => set('secondary_color', e.target.value)}
                      className="h-10 w-14 rounded-lg border border-gray-300 cursor-pointer p-0.5 bg-white" />
                    <input value={form.secondary_color ?? '#059669'} onChange={e => set('secondary_color', e.target.value)}
                      placeholder="#059669" className={INPUT} maxLength={7} />
                  </div>
                  <div className="mt-2 h-8 rounded-lg border border-gray-100 transition-all flex items-center px-3"
                    style={{ background: form.secondary_color ?? '#059669' }}>
                    <span className="text-white text-xs font-medium opacity-90">Secondary — student portal</span>
                  </div>
                </Field>
              </Row>

              {/* Live preview strip */}
              <div className="mt-2 rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-4 py-2 text-xs text-gray-500 bg-gray-50 font-medium border-b border-gray-100">Live Preview</div>
                <div className="flex items-center gap-3 p-4 bg-white flex-wrap">
                  <button type="button" className="px-4 py-2 text-white rounded-lg text-sm font-semibold shadow-sm"
                    style={{ background: form.primary_color ?? '#01696f' }}>Primary Button</button>
                  <button type="button" className="px-4 py-2 text-white rounded-lg text-sm font-semibold shadow-sm"
                    style={{ background: form.secondary_color ?? '#059669' }}>Secondary Button</button>
                  <span className="px-3 py-1 rounded-full text-xs font-semibold text-white"
                    style={{ background: form.primary_color ?? '#01696f' }}>Badge</span>
                  <div className="w-4 h-4 rounded-full" style={{ background: form.primary_color ?? '#01696f' }} />
                </div>
              </div>
            </Card>

            <Card title="Custom CSS" desc="Advanced: inject custom styles that override the default app appearance.">
              <Toggle
                checked={showCss}
                onChange={setShowCss}
                label="Enable Custom CSS"
                desc="Write raw CSS to override any default styles. Use with care."
              />
              {showCss && (
                <div className="mt-2">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-medium">⚠️ Advanced</span>
                    <span className="text-xs text-gray-400">Incorrect CSS may break the app layout.</span>
                  </div>
                  <textarea
                    value={form.custom_css ?? ''}
                    onChange={e => set('custom_css', e.target.value)}
                    rows={8}
                    placeholder={`/* Example: change sidebar background */\n.sidebar { background: #1a1a2e !important; }`}
                    className={INPUT + ' font-mono text-xs resize-y'}
                    spellCheck={false}
                  />
                </div>
              )}
            </Card>

            <SaveBar saving={saving} saved={saved} error={error} uploading={uploading} />
          </div>
        )}

        {/* ══════════════════════════════════════════
            TAB 3 — STUDENT PORTAL
        ══════════════════════════════════════════ */}
        {activeTab === 'portal' && (
          <div className="space-y-5">
            <Card title="Login Screen" desc="Content students see on the login page before signing in.">
              <Field label="Login Screen Message" hint="Shown below the sign-in form on the student login page.">
                <textarea value={form.student_login_message ?? ''} onChange={e => set('student_login_message', e.target.value)}
                  rows={3} placeholder="Welcome back! Log in to access your dashboard."
                  className={INPUT + ' resize-none'} />
              </Field>
            </Card>

            <Card title="Portal Notice Banner" desc="A persistent coloured banner inside the student dashboard.">
              <Field label="Notice Text" hint="Leave blank to hide the banner.">
                <input value={form.student_portal_notice ?? ''} onChange={e => set('student_portal_notice', e.target.value)}
                  placeholder="School will remain closed on 15th August." className={INPUT} />
              </Field>
              {form.student_portal_notice && (
                <div className="mt-1 rounded-lg px-4 py-2.5 text-white text-sm font-medium flex items-center gap-2"
                  style={{ background: form.secondary_color ?? '#059669' }}>
                  <span>📢</span>
                  <span>{form.student_portal_notice}</span>
                </div>
              )}
            </Card>

            <Card title="Scrolling Ticker" desc="A marquee text bar shown at the top of the student portal.">
              <Toggle
                checked={form.marquee_enabled ?? false}
                onChange={v => set('marquee_enabled', v)}
                label="Enable Marquee Ticker"
                desc="Shows a scrolling announcement bar at the very top of the student portal."
              />
              {form.marquee_enabled && (
                <Field label="Ticker Text">
                  <input value={form.marquee_text ?? ''} onChange={e => set('marquee_text', e.target.value)}
                    placeholder="📢 Important: Exams start from 20th June. Prepare well!" className={INPUT} />
                </Field>
              )}
            </Card>

            <Card title="Admissions" desc="Control the admissions status badge and application link.">
              <Toggle
                checked={form.admission_open ?? false}
                onChange={v => set('admission_open', v)}
                label="Admissions Currently Open"
                desc="Shows a green 'Admissions Open' badge on the landing page, student login, and admin header."
              />
              {form.admission_open && (
                <Field label="Application Form URL" hint="Link to your Google Form, Typeform, or any external form.">
                  <input value={form.admission_form_url ?? ''} onChange={e => set('admission_form_url', e.target.value)}
                    placeholder="https://forms.google.com/..." className={INPUT} />
                </Field>
              )}
            </Card>

            <Card title="Results Visibility" desc="Control who can see exam results.">
              <Field label="Who can view results?">
                <select value={form.results_visibility ?? 'students-only'}
                  onChange={e => set('results_visibility', e.target.value)}
                  className={INPUT}>
                  {RESULTS_VISIBILITY.map(r => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </Field>
            </Card>

            <SaveBar saving={saving} saved={saved} error={error} />
          </div>
        )}

        {/* ══════════════════════════════════════════
            TAB 4 — LANDING PAGE
        ══════════════════════════════════════════ */}
        {activeTab === 'landing' && (
          <div className="space-y-5">
            <Card title="Landing Page" desc="The public homepage visible to anyone who visits your app URL.">
              <Toggle
                checked={form.landing_page_enabled ?? true}
                onChange={v => set('landing_page_enabled', v)}
                label="Public Landing Page Enabled"
                desc="When disabled, visiting the root URL redirects directly to the student login."
              />
            </Card>

            <Card title="Hero Section" desc="The large banner at the top of the landing page.">
              <Field label="Hero Headline" hint="Main large heading in the hero. Defaults to the institute name.">
                <input value={form.landing_hero_title ?? ''} onChange={e => set('landing_hero_title', e.target.value)}
                  placeholder={form.name || 'Bansal Classes'} className={INPUT} />
              </Field>
              <Field label="Hero Subheading" hint="Shorter description below the headline.">
                <textarea value={form.landing_hero_subtitle ?? ''} onChange={e => set('landing_hero_subtitle', e.target.value)}
                  rows={2} placeholder="The complete digital portal for your coaching institute."
                  className={INPUT + ' resize-none'} />
              </Field>
              <Field label="Primary CTA Button Text" hint="The main call-to-action button label. Defaults to 'Student Portal'.">
                <input value={form.landing_hero_cta_text ?? ''} onChange={e => set('landing_hero_cta_text', e.target.value)}
                  placeholder="Student Portal" className={INPUT} />
              </Field>

              {/* Live preview */}
              <div className="mt-2 rounded-xl overflow-hidden border border-gray-200">
                <div className="px-4 py-2 text-xs text-gray-500 bg-gray-50 font-medium border-b border-gray-100">Hero Preview</div>
                <div className="p-6 text-white text-center rounded-b-xl"
                  style={{ background: `linear-gradient(135deg, ${form.primary_color ?? '#01696f'}ee 0%, ${form.primary_color ?? '#01696f'}99 100%)` }}>
                  <p className="text-lg font-extrabold">{form.landing_hero_title || form.name || 'Your Institute Name'}</p>
                  <p className="text-xs opacity-80 mt-1">{form.landing_hero_subtitle || 'Your sub-headline will appear here.'}</p>
                  <div className="mt-3 inline-block px-5 py-2 bg-white rounded-lg text-xs font-bold"
                    style={{ color: form.primary_color ?? '#01696f' }}>
                    {form.landing_hero_cta_text || 'Student Portal'} →
                  </div>
                </div>
              </div>
            </Card>

            <SaveBar saving={saving} saved={saved} error={error} />
          </div>
        )}

        {/* ══════════════════════════════════════════
            TAB 5 — ACADEMIC
        ══════════════════════════════════════════ */}
        {activeTab === 'academic' && (
          <div className="space-y-5">
            <Card title="Academic Configuration" desc="Core settings that apply to attendance, timetable, and fees.">
              <Row>
                <Field label="Current Academic Year" hint="e.g. 2025-26 — used as a label in exams and fees.">
                  <input value={form.academic_year ?? ''} onChange={e => set('academic_year', e.target.value)}
                    placeholder={`${new Date().getFullYear()}-${String(new Date().getFullYear() + 1).slice(2)}`}
                    className={INPUT} />
                </Field>
                <Field label="Timezone" hint="Used for attendance dates and exam scheduling.">
                  <select value={form.timezone ?? 'Asia/Kolkata'} onChange={e => set('timezone', e.target.value)}
                    className={INPUT}>
                    {TIMEZONES.map(tz => (
                      <option key={tz.value} value={tz.value}>{tz.label}</option>
                    ))}
                  </select>
                </Field>
              </Row>

              <div>
                <label className={LABEL}>Working Days <span className="font-normal text-gray-400">(controls attendance calendar)</span></label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {WORKING_DAYS.map(day => {
                    const active = (form.working_days ?? []).includes(day)
                    return (
                      <button key={day} type="button" onClick={() => toggleWorkingDay(day)}
                        className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold border-2 transition ${
                          active
                            ? 'border-teal-500 bg-teal-50 text-teal-800'
                            : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'
                        }`}>
                        {day}
                      </button>
                    )
                  })}
                </div>
                <p className={HINT}>Highlighted days appear in attendance records and timetable.</p>
              </div>
            </Card>

            <Card title="Fee Configuration" desc="Currency shown throughout fee management.">
              <Field label="Fee Currency">
                <select value={form.fee_currency ?? 'INR'}
                  onChange={e => {
                    const c = CURRENCIES.find(x => x.code === e.target.value)
                    set('fee_currency', e.target.value)
                    if (c) set('fee_currency_symbol', c.symbol)
                  }}
                  className={INPUT}>
                  {CURRENCIES.map(c => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
              </Field>
              <div className="mt-2 px-3 py-2 bg-gray-50 rounded-lg border border-gray-200 text-sm text-gray-700 inline-flex items-center gap-2">
                <span>Currency symbol used in fees:</span>
                <span className="font-bold text-teal-700 text-base">
                  {CURRENCIES.find(c => c.code === form.fee_currency)?.symbol ?? form.fee_currency_symbol ?? '₹'}
                </span>
              </div>
            </Card>

            <Card title="Student Registration">
              <Toggle
                checked={form.allow_student_self_register ?? false}
                onChange={v => set('allow_student_self_register', v)}
                label="Allow Student Self-Registration"
                desc="When enabled, students can create their own accounts from the login page."
              />
            </Card>

            <SaveBar saving={saving} saved={saved} error={error} />
          </div>
        )}

        {/* ══════════════════════════════════════════
            TAB 6 — FEATURE FLAGS
        ══════════════════════════════════════════ */}
        {activeTab === 'features' && (
          <div className="space-y-5">
            <Card
              title="Module Feature Flags"
              desc="Toggle entire sections on or off. Disabled modules disappear from all sidebars — both admin and student."
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FeatureCard
                  icon="✅" title="Attendance"
                  desc="Daily batch-wise attendance marking and student attendance records."
                  checked={form.feature_attendance ?? true}
                  onChange={v => set('feature_attendance', v)}
                />
                <FeatureCard
                  icon="📝" title="Exams &amp; Results"
                  desc="Create exams, enter marks, upload CSV results and view performance charts."
                  checked={form.feature_exams ?? true}
                  onChange={v => set('feature_exams', v)}
                />
                <FeatureCard
                  icon="💰" title="Fee Management"
                  desc="Track installments, due dates and payment status per student."
                  checked={form.feature_fees ?? true}
                  onChange={v => set('feature_fees', v)}
                />
                <FeatureCard
                  icon="🗓️" title="Timetable"
                  desc="Publish weekly class schedules per batch. Visible to students and admin."
                  checked={form.feature_timetable ?? true}
                  onChange={v => set('feature_timetable', v)}
                />
                <FeatureCard
                  icon="📁" title="Study Resources"
                  desc="Upload PDFs and notes. Students can download study material anytime."
                  checked={form.feature_resources ?? true}
                  onChange={v => set('feature_resources', v)}
                />
                <FeatureCard
                  icon="📢" title="Announcements"
                  desc="Post notices and updates. Every student sees them on their dashboard."
                  checked={form.feature_announcements ?? true}
                  onChange={v => set('feature_announcements', v)}
                />
              </div>

              <div className="mt-2 px-3 py-2.5 bg-blue-50 border border-blue-100 rounded-lg text-xs text-blue-700 flex items-start gap-2">
                <span className="text-base">ℹ️</span>
                <span>Changes take effect immediately after saving. Students and admins will see the updated sidebar on their next page load.</span>
              </div>
            </Card>

            <SaveBar saving={saving} saved={saved} error={error} />
          </div>
        )}

        {/* ══════════════════════════════════════════
            TAB 7 — SYSTEM
        ══════════════════════════════════════════ */}
        {activeTab === 'system' && (
          <div className="space-y-5">
            <Card title="Maintenance Mode" desc="Temporarily block all student access while you do updates or maintenance.">
              <Toggle
                checked={form.maintenance_mode ?? false}
                onChange={v => set('maintenance_mode', v)}
                label="Enable Maintenance Mode"
                desc="Students will see a maintenance screen and cannot access the portal. Admins are unaffected."
              />
              {form.maintenance_mode && (
                <>
                  <div className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 font-medium">
                    <span>⚠️</span>
                    <span>Maintenance mode is currently ON. Students cannot access the portal.</span>
                  </div>
                  <Field label="Maintenance Message" hint="Shown to students on the maintenance screen.">
                    <textarea value={form.maintenance_message ?? ''}
                      onChange={e => set('maintenance_message', e.target.value)}
                      rows={3}
                      placeholder="We are performing scheduled maintenance. We will be back shortly. Thank you for your patience."
                      className={INPUT + ' resize-none'} />
                  </Field>
                </>
              )}
            </Card>

            <Card title="Danger Zone" desc="Irreversible actions — use with caution.">
              <div className="rounded-xl border-2 border-red-100 bg-red-50/50 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-red-800">Reset Branding &amp; Notices to Defaults</p>
                    <p className="text-xs text-red-600 mt-0.5">
                      Clears custom CSS, resets colors to teal defaults, and removes all active banners and notices.
                      Institute name, logo, and contact info are preserved.
                    </p>
                  </div>
                  {!showReset ? (
                    <button type="button" onClick={() => setShowReset(true)}
                      className="flex-shrink-0 px-4 py-2 text-xs font-semibold text-red-700 border-2 border-red-300 bg-white rounded-lg hover:bg-red-50 transition">
                      Reset
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button type="button" onClick={() => setShowReset(false)}
                        className="px-3 py-1.5 text-xs font-medium text-gray-600 border border-gray-300 bg-white rounded-lg hover:bg-gray-50 transition">
                        Cancel
                      </button>
                      <button type="button" onClick={handleReset}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 transition">
                        Confirm Reset
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </Card>

            <SaveBar saving={saving} saved={saved} error={error} />
          </div>
        )}

      </form>
    </div>
  )
}
