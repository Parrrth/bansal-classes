'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()

// ── Shared style tokens ──────────────────────────────────────────────────────
const INPUT  = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 transition bg-white'
const LABEL  = 'block text-sm font-medium text-gray-700 mb-1'
const TOGGLE_BASE = 'relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500'

const TABS = [
  { id: 'identity',   label: 'Identity',        icon: '🏫' },
  { id: 'branding',   label: 'Branding',         icon: '🎨' },
  { id: 'portal',     label: 'Student Portal',   icon: '📣' },
  { id: 'landing',    label: 'Landing Page',     icon: '🌐' },
  { id: 'academic',   label: 'Academic',         icon: '📅' },
  { id: 'features',   label: 'Feature Flags',    icon: '🔧' },
  { id: 'system',     label: 'System',           icon: '⚠️' },
] as const

type TabId = typeof TABS[number]['id']
type Settings = Record<string, any>

const WORKING_DAYS_OPTIONS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const CURRENCIES = [
  { code: 'INR', symbol: '₹',    label: 'Indian Rupee (₹)' },
  { code: 'USD', symbol: '$',    label: 'US Dollar ($)' },
  { code: 'GBP', symbol: '£',    label: 'British Pound (£)' },
  { code: 'AED', symbol: 'د.إ',  label: 'UAE Dirham (د.إ)' },
  { code: 'SGD', symbol: 'S$',   label: 'Singapore Dollar (S$)' },
]
const TIMEZONES = [
  { value: 'Asia/Kolkata',         label: 'India (IST, UTC+5:30)' },
  { value: 'Asia/Dubai',           label: 'UAE (GST, UTC+4)' },
  { value: 'Asia/Singapore',       label: 'Singapore (SGT, UTC+8)' },
  { value: 'Europe/London',        label: 'UK (GMT/BST)' },
  { value: 'America/New_York',     label: 'US Eastern (EST/EDT)' },
  { value: 'America/Los_Angeles',  label: 'US Pacific (PST/PDT)' },
]

export default function SettingsPage() {
  const { refreshConfig } = useGlobalConfig()

  const [activeTab, setActiveTab]       = useState<TabId>('identity')
  const [form, setForm]                 = useState<Settings>({})
  const [settingsId, setSettingsId]     = useState<string | null>(null)
  const [loading, setLoading]           = useState(true)
  const [saving, setSaving]             = useState(false)
  const [saved, setSaved]               = useState(false)
  const [error, setError]               = useState('')
  const [showCustomCss, setShowCustomCss] = useState(false)

  // Logo upload
  const [logoFile, setLogoFile]             = useState<File | null>(null)
  const [logoPreview, setLogoPreview]       = useState<string | null>(null)
  const [uploadingLogo, setUploadingLogo]   = useState(false)

  // Favicon upload
  const [faviconFile, setFaviconFile]           = useState<File | null>(null)
  const [faviconPreview, setFaviconPreview]     = useState<string | null>(null)
  const [uploadingFavicon, setUploadingFavicon] = useState(false)

  // Reset confirm
  const [showResetConfirm, setShowResetConfirm] = useState(false)

  useEffect(() => {
    supabase.from('tenant_settings').select('*').maybeSingle()
      .then(({ data }) => {
        if (data) {
          setForm({
            ...data,
            working_days:        data.working_days        ?? ['Mon','Tue','Wed','Thu','Fri','Sat'],
            fee_currency:        data.fee_currency        ?? 'INR',
            fee_currency_symbol: data.fee_currency_symbol ?? '₹',
          })
          setSettingsId(data.id)
          if (data.custom_css) setShowCustomCss(true)
        }
        setLoading(false)
      })
  }, [])

  function set(k: string, v: unknown) { setForm(p => ({ ...p, [k]: v })) }

  // ── Logo upload ──────────────────────────────────────────────────────────
  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setLogoFile(file)
    setLogoPreview(URL.createObjectURL(file))
  }
  async function uploadLogo(): Promise<string | null> {
    if (!logoFile) return null
    setUploadingLogo(true)
    const ext = logoFile.name.split('.').pop()
    const path = `logos/institute-logo.${ext}`
    const { error } = await supabase.storage.from('institute-assets').upload(path, logoFile, { upsert: true })
    setUploadingLogo(false)
    if (error) { setError('Logo upload failed: ' + error.message); return null }
    const { data } = supabase.storage.from('institute-assets').getPublicUrl(path)
    return data.publicUrl
  }

  // ── Favicon upload ───────────────────────────────────────────────────────
  function handleFaviconChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setFaviconFile(file)
    setFaviconPreview(URL.createObjectURL(file))
  }
  async function uploadFavicon(): Promise<string | null> {
    if (!faviconFile) return null
    setUploadingFavicon(true)
    const ext = faviconFile.name.split('.').pop()
    const path = `favicons/favicon.${ext}`
    const { error } = await supabase.storage.from('institute-assets').upload(path, faviconFile, { upsert: true })
    setUploadingFavicon(false)
    if (error) { setError('Favicon upload failed: ' + error.message); return null }
    const { data } = supabase.storage.from('institute-assets').getPublicUrl(path)
    return data.publicUrl
  }

  // ── Save ─────────────────────────────────────────────────────────────────
  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true); setError(''); setSaved(false)

    let logoUrl    = form.logo_url    ?? null
    let faviconUrl = form.favicon_url ?? null

    if (logoFile) {
      const uploaded = await uploadLogo()
      if (!uploaded) { setSaving(false); return }
      logoUrl = uploaded
    }
    if (faviconFile) {
      const uploaded = await uploadFavicon()
      if (!uploaded) { setSaving(false); return }
      faviconUrl = uploaded
    }

    const currency = CURRENCIES.find(c => c.code === form.fee_currency)

    const payload: Settings = {
      // Identity
      name:               form.name?.trim()     || 'My Institute',
      slug:               form.slug?.trim()     || null,
      tagline:            form.tagline?.trim()  || null,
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
      custom_css:         showCustomCss ? (form.custom_css?.trim() || null) : null,
      // Student portal
      student_login_message:    form.student_login_message?.trim()    || null,
      student_portal_notice:    form.student_portal_notice?.trim()    || null,
      marquee_text:             form.marquee_text?.trim()             || null,
      marquee_enabled:          form.marquee_enabled   ?? false,
      admission_open:           form.admission_open    ?? false,
      admission_form_url:       form.admission_form_url?.trim()       || null,
      results_visibility:       form.results_visibility               || 'students-only',
      // Landing page
      landing_hero_title:       form.landing_hero_title?.trim()       || null,
      landing_hero_subtitle:    form.landing_hero_subtitle?.trim()    || null,
      landing_hero_cta_text:    form.landing_hero_cta_text?.trim()    || null,
      // Academic
      academic_year:      form.academic_year?.trim() || new Date().getFullYear() + '-' + (new Date().getFullYear() + 1).toString().slice(2),
      timezone:           form.timezone        || 'Asia/Kolkata',
      working_days:       form.working_days    || ['Mon','Tue','Wed','Thu','Fri','Sat'],
      fee_currency:       form.fee_currency    || 'INR',
      fee_currency_symbol: currency?.symbol   || form.fee_currency_symbol || '₹',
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
      maintenance_message:     form.maintenance_message?.trim()       || null,
    }

    const { error: saveError } = settingsId
      ? await supabase.from('tenant_settings').update(payload).eq('id', settingsId)
      : await supabase.from('tenant_settings').insert(payload)

    if (saveError) { setError(saveError.message); setSaving(false); return }

    if (logoUrl)    set('logo_url', logoUrl)
    if (faviconUrl) set('favicon_url', faviconUrl)
    setLogoFile(null); setLogoPreview(null)
    setFaviconFile(null); setFaviconPreview(null)

    await refreshConfig()

    setSaved(true); setSaving(false)
    setTimeout(() => setSaved(false), 4000)
  }

  // ── Working days toggle ──────────────────────────────────────────────────
  function toggleWorkingDay(day: string) {
    const current: string[] = form.working_days ?? []
    const next = current.includes(day)
      ? current.filter(d => d !== day)
      : [...current, day]
    set('working_days', next)
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-4 animate-pulse">
        <div className="h-7 bg-gray-200 rounded w-40 mb-6" />
        <div className="flex gap-2 mb-6">
          {TABS.map(t => <div key={t.id} className="h-9 w-24 bg-gray-100 rounded-lg" />)}
        </div>
        {[...Array(5)].map((_, i) => <div key={i} className="h-12 bg-gray-100 rounded-lg" />)}
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto">

      {/* ── Page Header ── */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">Institute Settings</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Manage everything — branding, content, features and system controls.
        </p>
      </div>

      {/* ── Tab Navigation ── */}
      <div className="flex gap-1 flex-wrap mb-6 bg-gray-100 p-1 rounded-xl">
        {TABS.map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition
              ${
                activeTab === tab.id
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-white/60'
              }`}
          >
            <span>{tab.icon}</span>
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      <form onSubmit={handleSave}>

        {/* ════════════════════════════════════════════════════════
            TAB 1 — IDENTITY
        ════════════════════════════════════════════════════════ */}
        {activeTab === 'identity' && (
          <div className="space-y-5">

            <Card title="Institute Identity" desc="Your core brand details visible across the entire app.">
              {/* Logo */}
              <div>
                <label className={LABEL}>Institute Logo</label>
                <div className="flex items-center gap-4">
                  {(logoPreview || form.logo_url) && (
                    <img
                      src={logoPreview ?? form.logo_url}
                      alt="Logo"
                      className="h-16 w-auto max-w-[120px] object-contain border border-gray-200 rounded-xl p-1.5 bg-white shadow-sm"
                    />
                  )}
                  <div className="space-y-1.5">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition">
                      <span>🖼️</span>
                      <span>{uploadingLogo ? 'Uploading…' : logoPreview ? 'Change Logo' : 'Upload Logo'}</span>
                      <input type="file" accept="image/*" onChange={handleLogoChange} className="hidden" />
                    </label>
                    {logoPreview && (
                      <button type="button" onClick={() => { setLogoFile(null); setLogoPreview(null) }}
                        className="block text-xs text-red-400 hover:underline ml-1">Remove new logo</button>
                    )}
                    <p className="text-xs text-gray-400 ml-1">PNG, SVG or WebP. Max 2MB. Shown in sidebar, login & landing page.</p>
                  </div>
                </div>
              </div>

              {/* Favicon */}
              <div>
                <label className={LABEL}>Favicon <span className="text-gray-400 font-normal">(browser tab icon)</span></label>
                <div className="flex items-center gap-4">
                  {(faviconPreview || form.favicon_url) && (
                    <img
                      src={faviconPreview ?? form.favicon_url}
                      alt="Favicon"
                      className="h-8 w-8 object-contain border border-gray-200 rounded-md bg-white"
                    />
                  )}
                  <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition">
                    <span>📌</span>
                    <span>{uploadingFavicon ? 'Uploading…' : faviconPreview ? 'Change Favicon' : 'Upload Favicon'}</span>
                    <input type="file" accept="image/*" onChange={handleFaviconChange} className="hidden" />
                  </label>
                  {faviconPreview && (
                    <button type="button" onClick={() => { setFaviconFile(null); setFaviconPreview(null) }}
                      className="text-xs text-red-400 hover:underline">Remove</button>
                  )}
                </div>
                <p className="text-xs text-gray-400 mt-1">Square PNG/ICO, ideally 32×32 px or 64×64 px.</p>
              </div>

              <Row>
                <Field label="Institute Name *">
                  <input value={form.name ?? ''} onChange={e => set('name', e.target.value)}
                    placeholder="e.g. Bansal Classes" className={INPUT} required />
                </Field>
                <Field label="Tagline">
                  <input value={form.tagline ?? ''} onChange={e => set('tagline', e.target.value)}
                    placeholder="Your success is our mission" className={INPUT} />
                </Field>
              </Row>

              <Field label="About the Institute" hint="Shown on the public landing page.">
                <textarea value={form.about_text ?? ''} onChange={e => set('about_text', e.target.value)}
                  rows={3} placeholder="A brief description of your institute…" className={INPUT + ' resize-none'} />
              </Field>

              <Field label="URL Slug" hint="Used to identify your institute in system URLs.">
                <input value={form.slug ?? ''} onChange={e => set('slug', e.target.value)}
                  placeholder="bansal-classes" className={INPUT} />
              </Field>
            </Card>

            <Card title="Contact Information" desc="Displayed in the app footer and landing page.">
              <Field label="Address">
                <textarea value={form.address ?? ''} onChange={e => set('address', e.target.value)}
                  rows={2} placeholder="Institute address" className={INPUT + ' resize-none'} />
              </Field>
              <Row>
                <Field label="Phone">
                  <input value={form.phone ?? ''} onChange={e => set('phone', e.target.value)}
                    placeholder="+91 99999 00000" className={INPUT} />
                </Field>
                <Field label="Email">
                  <input type="email" value={form.email ?? ''} onChange={e => set('email', e.target.value)}
                    placeholder="info@institute.com" className={INPUT} />
                </Field>
              </Row>
              <Row>
                <Field label="Website">
                  <input value={form.website ?? ''} onChange={e => set('website', e.target.value)}
                    placeholder="https://yoursite.com" className={INPUT} />
                </Field>
                <Field label="Footer Text">
                  <input value={form.footer_text ?? ''} onChange={e => set('footer_text', e.target.value)}
                    placeholder={`© ${new Date().getFullYear()} My Institute. All rights reserved.`} className={INPUT} />
                </Field>
              </Row>
            </Card>

            <Card title="Social Media & Messaging" desc="Links shown in the landing page footer and student portal. Leave blank to hide.">
              <Row>
                <Field label="Instagram URL">
                  <input value={form.instagram_url ?? ''} onChange={e => set('instagram_url', e.target.value)}
                    placeholder="https://instagram.com/yourpage" className={INPUT} />
                </Field>
                <Field label="YouTube Channel URL">
                  <input value={form.youtube_url ?? ''} onChange={e => set('youtube_url', e.target.value)}
                    placeholder="https://youtube.com/@yourchannel" className={INPUT} />
                </Field>
              </Row>
              <Row>
                <Field label="Facebook Page URL">
                  <input value={form.facebook_url ?? ''} onChange={e => set('facebook_url', e.target.value)}
                    placeholder="https://facebook.com/yourpage" className={INPUT} />
                </Field>
                <Field label="WhatsApp Number" hint="Used for WhatsApp chat button. Include country code.">
                  <input value={form.whatsapp_number ?? ''} onChange={e => set('whatsapp_number', e.target.value)}
                    placeholder="+919999900000" className={INPUT} />
                </Field>
              </Row>
            </Card>

            <SaveBar saving={saving} saved={saved} error={error} uploadingLogo={uploadingLogo || uploadingFavicon} />
          </div>
        )}

        {/* ════════════════════════════════════════════════════════
            TAB 2 — BRANDING
        ════════════════════════════════════════════════════════ */}
        {activeTab === 'branding' && (
          <div className="space-y-5">
            <Card title="Color Scheme" desc="These colors apply instantly across the entire app — sidebars, buttons, and accents.">
              <Row>
                <Field label="Primary Color" hint="Main action color — buttons, active links, highlights.">
                  <div className="flex items-center gap-2">
                    <input type="color" value={form.primary_color ?? '#01696f'}
                      onChange={e => set('primary_color', e.target.value)}
                      className="h-10 w-14 rounded-lg border border-gray-300 cursor-pointer p-0.5" />
                    <input value={form.primary_color ?? ''} onChange={e => set('primary_color', e.target.value)}
                      placeholder="#01696f" className={INPUT} />
                  </div>
                  <div className="mt-2 h-6 rounded-md transition-all" style={{ background: form.primary_color ?? '#01696f' }} />
                </Field>
                <Field label="Secondary Color" hint="Used for student portal accents.">
                  <div className="flex items-center gap-2">
                    <input type="color" value={form.secondary_color ?? '#059669'}
                      onChange={e => set('secondary_color', e.target.value)}
                      className="h-10 w-14 rounded-lg border border-gray-300 cursor-pointer p-0.5" />
                    <input value={form.secondary_color ?? ''} onChange={e => set('secondary_color', e.target.value)}
                      placeholder="#059669" className={INPUT} />
                  </div>
                  <div className="mt-2 h-6 rounded-md transition-all" style={{ background: form.secondary_color ?? '#059669' }} />
                </Field>
              </Row>
              <div className="rounded-xl border border-gray-200 p-4 bg-gray-50">
                <p className="text-xs font-medium text-gray-600 mb-2">Live Preview</p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-3 py-1.5 rounded-lg text-white text-sm font-medium" style={{ background: form.primary_color ?? '#01696f' }}>Primary Button</span>
                  <span className="px-3 py-1.5 rounded-lg text-white text-sm font-medium" style={{ background: form.secondary_color ?? '#059669' }}>Secondary Button</span>
                  <span className="px-3 py-1.5 rounded-lg text-sm font-medium border" style={{ color: form.primary_color ?? '#01696f', borderColor: form.primary_color ?? '#01696f' }}>Outlined</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ background: (form.primary_color ?? '#01696f') + '20', color: form.primary_color ?? '#01696f' }}>Badge</span>
                </div>
              </div>
            </Card>

            <Card title="Advanced: Custom CSS" desc="For power users. Injected globally into the app after every save.">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-sm font-medium text-gray-700">Enable Custom CSS</p>
                  <p className="text-xs text-gray-400">Overrides default styles site-wide. Use with caution.</p>
                </div>
                <Toggle checked={showCustomCss} onChange={v => { setShowCustomCss(v); if (!v) set('custom_css', null) }} />
              </div>
              {showCustomCss && (
                <Field label="Custom CSS" hint="Standard CSS. Avoid overriding critical layout or auth styles.">
                  <textarea
                    value={form.custom_css ?? ''}
                    onChange={e => set('custom_css', e.target.value)}
                    rows={8}
                    spellCheck={false}
                    placeholder={`/* Example: change sidebar background */\n.sidebar { background: #1a1a2e !important; }\n\n/* Hide a specific element */\n.student-banner { display: none; }`}
                    className={INPUT + ' resize-y font-mono text-xs leading-relaxed'}
                  />
                </Field>
              )}
            </Card>

            <SaveBar saving={saving} saved={saved} error={error} uploadingLogo={uploadingLogo || uploadingFavicon} />
          </div>
        )}

        {/* ════════════════════════════════════════════════════════
            TAB 3 — STUDENT PORTAL
        ════════════════════════════════════════════════════════ */}
        {activeTab === 'portal' && (
          <div className="space-y-5">
            <Card title="Student Login Screen" desc="Customise the message students see on the login page.">
              <Field label="Login Page Message" hint="Shown below the sign-in heading on the student login screen.">
                <textarea value={form.student_login_message ?? ''} onChange={e => set('student_login_message', e.target.value)}
                  rows={2} placeholder="Welcome back! Sign in to access your dashboard." className={INPUT + ' resize-none'} />
              </Field>
            </Card>

            <Card title="Student Dashboard Banner" desc="A notice bar shown at the top of every student's dashboard.">
              <Field label="Portal Notice / Banner" hint="Leave blank to hide the banner.">
                <textarea value={form.student_portal_notice ?? ''} onChange={e => set('student_portal_notice', e.target.value)}
                  rows={2} placeholder="e.g. Exams start from 10th Jan. Carry your admit card." className={INPUT + ' resize-none'} />
              </Field>
            </Card>

            <Card title="Marquee / Ticker" desc="A scrolling text bar shown at the top of the student portal.">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-sm font-medium text-gray-700">Enable Marquee</p>
                  <p className="text-xs text-gray-400">Shows a scrolling text bar on student screens</p>
                </div>
                <Toggle checked={form.marquee_enabled ?? false} onChange={v => set('marquee_enabled', v)} />
              </div>
              {form.marquee_enabled && (
                <Field label="Marquee Text">
                  <input value={form.marquee_text ?? ''} onChange={e => set('marquee_text', e.target.value)}
                    placeholder="📢 Welcome to the new academic year! Best of luck for your exams." className={INPUT} />
                </Field>
              )}
            </Card>

            <Card title="Admissions" desc="Control the admission status shown to students and visitors.">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-sm font-medium text-gray-700">Admissions Open</p>
                  <p className="text-xs text-gray-400">Displays an "Admissions Open" badge on the landing page and student portal</p>
                </div>
                <Toggle checked={form.admission_open ?? false} onChange={v => set('admission_open', v)} />
              </div>
              {form.admission_open && (
                <Field label="Admission Form URL" hint="Optional link to an external form or Google Form.">
                  <input value={form.admission_form_url ?? ''} onChange={e => set('admission_form_url', e.target.value)}
                    placeholder="https://forms.google.com/..." className={INPUT} />
                </Field>
              )}
            </Card>

            <Card title="Results Visibility" desc="Control who can see exam results.">
              <Field label="Who can see results?">
                <select value={form.results_visibility ?? 'students-only'} onChange={e => set('results_visibility', e.target.value)} className={INPUT}>
                  <option value="students-only">Students Only (default)</option>
                  <option value="public">Anyone (public)</option>
                  <option value="disabled">Nobody (hidden)</option>
                </select>
              </Field>
            </Card>

            <SaveBar saving={saving} saved={saved} error={error} uploadingLogo={false} />
          </div>
        )}

        {/* ════════════════════════════════════════════════════════
            TAB 4 — LANDING PAGE
        ════════════════════════════════════════════════════════ */}
        {activeTab === 'landing' && (
          <div className="space-y-5">
            <Card title="Hero Section" desc="The first thing visitors see on your public landing page (/).">
              <Field label="Hero Heading" hint="Large headline. e.g. the institute name or a motivational line.">
                <input value={form.landing_hero_title ?? ''} onChange={e => set('landing_hero_title', e.target.value)}
                  placeholder="Welcome to Bansal Classes" className={INPUT} />
              </Field>
              <Field label="Hero Sub-heading">
                <input value={form.landing_hero_subtitle ?? ''} onChange={e => set('landing_hero_subtitle', e.target.value)}
                  placeholder="The complete digital management portal for your coaching institute." className={INPUT} />
              </Field>
              <Field label="Student CTA Button Text" hint='Text on the main call-to-action button in the hero.'>
                <input value={form.landing_hero_cta_text ?? ''} onChange={e => set('landing_hero_cta_text', e.target.value)}
                  placeholder="Student Portal" className={INPUT} />
              </Field>
            </Card>

            <Card title="Live Preview" desc="This is how your landing page hero will appear to visitors.">
              <div className="rounded-xl overflow-hidden border border-gray-200">
                <div className="px-8 py-10 text-center text-white"
                  style={{ background: `linear-gradient(135deg, ${form.primary_color ?? '#01696f'}ee 0%, ${form.primary_color ?? '#01696f'}99 100%)` }}>
                  {form.logo_url && (
                    <img src={form.logo_url} alt="logo" className="h-12 mx-auto mb-3 object-contain" />
                  )}
                  <h2 className="text-2xl font-extrabold mb-2">
                    {form.landing_hero_title || form.name || 'Institute Name'}
                  </h2>
                  <p className="text-white/80 text-sm mb-4">
                    {form.landing_hero_subtitle || 'Your tagline goes here'}
                  </p>
                  <span className="inline-block px-5 py-2 bg-white rounded-xl text-sm font-semibold"
                    style={{ color: form.primary_color ?? '#01696f' }}>
                    {form.landing_hero_cta_text || 'Student Portal'} →
                  </span>
                </div>
              </div>
            </Card>

            <SaveBar saving={saving} saved={saved} error={error} uploadingLogo={false} />
          </div>
        )}

        {/* ════════════════════════════════════════════════════════
            TAB 5 — ACADEMIC
        ════════════════════════════════════════════════════════ */}
        {activeTab === 'academic' && (
          <div className="space-y-5">
            <Card title="Academic Configuration" desc="Academic year, timezone, and schedule settings.">
              <Row>
                <Field label="Academic Year">
                  <input value={form.academic_year ?? ''} onChange={e => set('academic_year', e.target.value)}
                    placeholder="2025-26" className={INPUT} />
                </Field>
                <Field label="Timezone">
                  <select value={form.timezone ?? 'Asia/Kolkata'} onChange={e => set('timezone', e.target.value)} className={INPUT}>
                    {TIMEZONES.map(tz => (
                      <option key={tz.value} value={tz.value}>{tz.label}</option>
                    ))}
                  </select>
                </Field>
              </Row>

              <Field label="Working Days" hint="Used for attendance calendar highlighting.">
                <div className="flex flex-wrap gap-2 mt-1">
                  {WORKING_DAYS_OPTIONS.map(day => {
                    const active = (form.working_days ?? []).includes(day)
                    return (
                      <button key={day} type="button" onClick={() => toggleWorkingDay(day)}
                        className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition
                          ${active
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-white text-gray-600 border-gray-300 hover:border-teal-400'}`}>
                        {day}
                      </button>
                    )
                  })}
                </div>
              </Field>
            </Card>

            <Card title="Fee Settings" desc="Currency shown across all fee-related screens.">
              <Field label="Currency">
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
              <p className="text-xs text-gray-400">
                Currency symbol used in fee tables:{' '}
                <strong>{CURRENCIES.find(c => c.code === form.fee_currency)?.symbol ?? '₹'}</strong>
              </p>
            </Card>

            <Card title="Student Registration" desc="Control whether students can register themselves.">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-700">Allow Student Self-Registration</p>
                  <p className="text-xs text-gray-400">When ON, students can create their own accounts from the login page.</p>
                </div>
                <Toggle
                  checked={form.allow_student_self_register ?? false}
                  onChange={v => set('allow_student_self_register', v)}
                />
              </div>
            </Card>

            <SaveBar saving={saving} saved={saved} error={error} uploadingLogo={false} />
          </div>
        )}

        {/* ════════════════════════════════════════════════════════
            TAB 6 — FEATURE FLAGS
        ════════════════════════════════════════════════════════ */}
        {activeTab === 'features' && (
          <div className="space-y-5">
            <Card title="Feature Toggles" desc="Disabled features are completely hidden from both admin and student navigation. No data is deleted — just hidden.">
              <div className="divide-y divide-gray-100">
                {[
                  { key: 'feature_attendance',   label: 'Attendance',        desc: 'Daily batch attendance marking and student attendance view.' },
                  { key: 'feature_exams',         label: 'Exams & Results',   desc: 'Exam creation, marks entry, CSV upload, and student results.' },
                  { key: 'feature_fees',          label: 'Fee Management',    desc: 'Fee tracking, installments, due dates, and student fee view.' },
                  { key: 'feature_timetable',     label: 'Timetable',         desc: 'Weekly class schedules per batch visible to students and admin.' },
                  { key: 'feature_resources',     label: 'Study Resources',   desc: 'Upload and download PDFs, notes, and study materials.' },
                  { key: 'feature_announcements', label: 'Announcements',     desc: 'Post notices and updates visible on all student dashboards.' },
                ].map(f => (
                  <div key={f.key} className="flex items-start justify-between py-4 gap-4">
                    <div>
                      <p className="text-sm font-medium text-gray-800">{f.label}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{f.desc}</p>
                    </div>
                    <Toggle checked={(form as any)[f.key] ?? true} onChange={v => set(f.key, v)} />
                  </div>
                ))}
              </div>
            </Card>
            <SaveBar saving={saving} saved={saved} error={error} uploadingLogo={false} />
          </div>
        )}

        {/* ════════════════════════════════════════════════════════
            TAB 7 — SYSTEM
        ════════════════════════════════════════════════════════ */}
        {activeTab === 'system' && (
          <div className="space-y-5">

            <Card title="Maintenance Mode" desc="When enabled, all non-admin users see a maintenance screen instead of the app.">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-sm font-medium text-gray-700">Enable Maintenance Mode</p>
                  <p className="text-xs text-gray-400">Students cannot log in while this is ON. Admins are unaffected.</p>
                </div>
                <Toggle checked={form.maintenance_mode ?? false} onChange={v => set('maintenance_mode', v)} />
              </div>
              {form.maintenance_mode && (
                <>
                  <div className="flex items-center gap-2 mb-3 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg">
                    <span className="text-amber-600 text-sm">⚠️</span>
                    <p className="text-xs text-amber-700 font-medium">Maintenance mode is currently ON. Students cannot access the portal.</p>
                  </div>
                  <Field label="Maintenance Message">
                    <textarea value={form.maintenance_message ?? ''} onChange={e => set('maintenance_message', e.target.value)}
                      rows={2} placeholder="We are currently under maintenance. Please check back soon."
                      className={INPUT + ' resize-none'} />
                  </Field>
                </>
              )}
            </Card>

            <Card title="Data Export" desc="Download your institute data as CSV files.">
              <div className="flex flex-wrap gap-3">
                <a href="/api/admin/export/students"
                  className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition">
                  📥 Export Students CSV
                </a>
                <a href="/api/admin/export/fees"
                  className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition">
                  📥 Export Fee Records CSV
                </a>
              </div>
              <p className="text-xs text-gray-400 mt-2">Files download directly to your device.</p>
            </Card>

            <Card title="Danger Zone" desc="Irreversible actions. Proceed with caution.">
              <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4">
                <p className="text-sm font-medium text-red-800 mb-1">Reset Settings to Defaults</p>
                <p className="text-xs text-red-600 mb-3">This will clear all branding, colors, messages and toggles. Student data is NOT affected.</p>
                {!showResetConfirm ? (
                  <button type="button" onClick={() => setShowResetConfirm(true)}
                    className="px-4 py-2 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 transition">
                    Reset to Defaults
                  </button>
                ) : (
                  <div className="flex items-center gap-3">
                    <p className="text-xs text-red-700 font-medium">Are you absolutely sure?</p>
                    <button type="button" onClick={async () => {
                      if (!settingsId) return
                      await supabase.from('tenant_settings').update({
                        primary_color: '#01696f', secondary_color: '#059669',
                        custom_css: null,
                        student_login_message: null, student_portal_notice: null,
                        marquee_enabled: false, marquee_text: null,
                        maintenance_mode: false, feature_timetable: true,
                        feature_exams: true, feature_resources: true,
                        feature_announcements: true, feature_attendance: true,
                        feature_fees: true,
                      }).eq('id', settingsId)
                      await refreshConfig()
                      setShowResetConfirm(false)
                      setShowCustomCss(false)
                      setSaved(true); setTimeout(() => setSaved(false), 3000)
                    }}
                      className="px-3 py-1.5 bg-red-600 text-white text-xs font-semibold rounded-lg hover:bg-red-700 transition">
                      Yes, Reset
                    </button>
                    <button type="button" onClick={() => setShowResetConfirm(false)}
                      className="px-3 py-1.5 border border-gray-300 text-xs font-medium rounded-lg hover:bg-gray-50 transition">
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </Card>

            <SaveBar saving={saving} saved={saved} error={error} uploadingLogo={false} />
          </div>
        )}

      </form>
    </div>
  )
}

// ── Sub-components ───────────────────────────────────────────────────────────

function Card({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl px-6 py-5 space-y-4">
      <div className="border-b border-gray-100 pb-3">
        <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
        {desc && <p className="text-xs text-gray-400 mt-0.5">{desc}</p>}
      </div>
      {children}
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className={LABEL}>{label}</label>
      {hint && <p className="text-xs text-gray-400 mb-1.5">{hint}</p>}
      {children}
    </div>
  )
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{children}</div>
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`${TOGGLE_BASE} ${checked ? 'bg-teal-600' : 'bg-gray-300'}`}
    >
      <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition ${
        checked ? 'translate-x-4' : 'translate-x-1'
      }`} />
    </button>
  )
}

function SaveBar({ saving, saved, error, uploadingLogo }: {
  saving: boolean; saved: boolean; error: string; uploadingLogo: boolean
}) {
  return (
    <div className="flex items-center gap-3 flex-wrap">
      <button type="submit" disabled={saving || uploadingLogo}
        className="px-6 py-2.5 bg-teal-700 text-white text-sm font-semibold rounded-xl hover:bg-teal-800 disabled:opacity-50 transition">
        {saving ? 'Saving…' : '💾 Save Changes'}
      </button>
      {saved && (
        <span className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-1.5">✅ Saved successfully.</span>
      )}
      {error && (
        <span className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5">{error}</span>
      )}
    </div>
  )
}
