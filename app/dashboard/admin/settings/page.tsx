'use client'

import { useState, useEffect, useCallback } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type Tab = 'identity' | 'branding' | 'portal' | 'admissions' | 'contact' | 'academic' | 'features' | 'seo' | 'system'

type BatchOption = { id: string; name: string }

interface Settings {
  id: string
  // Identity
  name: string
  tagline: string
  logo_url: string
  favicon_url: string
  about_text: string
  // Branding
  primary_color: string
  secondary_color: string
  accent_color: string
  text_color: string
  background_color: string
  custom_css: string
  // Portal / Landing
  student_login_message: string
  student_portal_notice: string
  marquee_text: string
  marquee_enabled: boolean
  admission_open: boolean
  admission_open_batches: string[]
  admission_deadline: string
  admission_note: string
  admission_closed_message: string   // NEW — shown on landing when admissions are closed
  results_visibility: string
  landing_page_enabled: boolean
  landing_hero_title: string
  landing_hero_subtitle: string
  landing_hero_cta_text: string
  landing_features_json: any[]
  testimonials_json: any[]
  // Contact
  address: string
  phone: string
  email: string
  website: string
  contact_phone: string
  contact_email: string
  footer_text: string
  instagram_url: string
  youtube_url: string
  facebook_url: string
  whatsapp_number: string
  // Academic
  academic_year: string
  timezone: string
  working_days: string[]
  fee_currency: string
  fee_currency_symbol: string
  date_format: string
  language: string
  allow_student_self_register: boolean
  // Features
  feature_timetable: boolean
  feature_exams: boolean
  feature_resources: boolean
  feature_announcements: boolean
  feature_attendance: boolean
  feature_fees: boolean
  // SEO
  seo_title: string
  seo_description: string
  og_image_url: string
  // System
  maintenance_mode: boolean
  maintenance_message: string
  onboarding_completed: boolean
  onboarding_step: number
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const DATE_FORMATS = [
  { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY — 21/05/2026 (India default)' },
  { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY — 05/21/2026 (US)' },
  { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD — 2026-05-21 (ISO 8601)' },
  { value: 'DD-MM-YYYY', label: 'DD-MM-YYYY — 21-05-2026' },
  { value: 'DD MMM YYYY', label: 'DD MMM YYYY — 21 May 2026' },
]

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi (हिन्दी)' },
  { value: 'mr', label: 'Marathi (मराठी)' },
  { value: 'gu', label: 'Gujarati (ગુજરાતી)' },
  { value: 'ta', label: 'Tamil (தமிழ்)' },
  { value: 'te', label: 'Telugu (తెలుగు)' },
  { value: 'bn', label: 'Bengali (বাংলা)' },
]

export default function SettingsPage() {
  const { refreshConfig } = useGlobalConfig()
  const [activeTab, setActiveTab] = useState<Tab>('identity')
  const [settings, setSettings] = useState<Settings | null>(null)
  const [allBatches, setAllBatches] = useState<BatchOption[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [uploadingFavicon, setUploadingFavicon] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [jsonErrors, setJsonErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    Promise.all([
      fetch('/api/admin/get-settings').then(r => r.json()),
      fetch('/api/admin/batches').then(r => r.json()).catch(() => ({ batches: [] })),
    ]).then(([data, bData]) => {
      if (data && !data.error) {
        if (typeof data.working_days === 'string') {
          try { data.working_days = JSON.parse(data.working_days) } catch { data.working_days = [] }
        }
        if (!Array.isArray(data.working_days)) data.working_days = []
        if (typeof data.landing_features_json === 'string') {
          try { data.landing_features_json = JSON.parse(data.landing_features_json) } catch { data.landing_features_json = [] }
        }
        if (!Array.isArray(data.landing_features_json)) data.landing_features_json = []
        if (typeof data.testimonials_json === 'string') {
          try { data.testimonials_json = JSON.parse(data.testimonials_json) } catch { data.testimonials_json = [] }
        }
        if (!Array.isArray(data.testimonials_json)) data.testimonials_json = []
        if (typeof data.admission_open_batches === 'string') {
          try { data.admission_open_batches = JSON.parse(data.admission_open_batches) } catch { data.admission_open_batches = [] }
        }
        if (!Array.isArray(data.admission_open_batches)) data.admission_open_batches = []
        if (!data.admission_note) data.admission_note = ''
        if (!data.admission_deadline) data.admission_deadline = ''
        if (!data.admission_closed_message) data.admission_closed_message = ''
        setSettings(data)
      }
      const bArr: BatchOption[] = Array.isArray(bData)
        ? bData
        : Array.isArray(bData?.batches)
          ? bData.batches
          : []
      setAllBatches(bArr)
    }).catch(err => console.error('[Settings] load error:', err))
    .finally(() => setLoading(false))
  }, [])

  const update = useCallback(<K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings(prev => prev ? { ...prev, [key]: value } : prev)
  }, [])

  const toggleDay = (day: string) => {
    if (!settings) return
    const current = settings.working_days || []
    const next = current.includes(day) ? current.filter(d => d !== day) : [...current, day]
    update('working_days', next)
  }

  const toggleOpenBatch = (id: string) => {
    if (!settings) return
    const current = settings.admission_open_batches || []
    const next = current.includes(id) ? current.filter(b => b !== id) : [...current, id]
    update('admission_open_batches', next)
  }

  const updateJson = (key: 'landing_features_json' | 'testimonials_json', raw: string) => {
    try {
      const parsed = JSON.parse(raw)
      update(key, parsed)
      setJsonErrors(prev => { const n = { ...prev }; delete n[key]; return n })
    } catch {
      setJsonErrors(prev => ({ ...prev, [key]: 'Invalid JSON — fix before saving' }))
    }
  }

  const save = async () => {
    if (!settings) return
    if (Object.keys(jsonErrors).length > 0) {
      setSaveMsg({ type: 'error', text: 'Fix JSON errors before saving.' })
      return
    }
    setSaving(true)
    setSaveMsg(null)
    try {
      const res = await fetch('/api/admin/update-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        setSaveMsg({ type: 'error', text: data.error || 'Save failed' })
      } else {
        setSettings(prev => prev ? { ...prev, ...data } : data)
        setSaveMsg({ type: 'success', text: 'Settings saved successfully!' })
        refreshConfig?.()
        setTimeout(() => setSaveMsg(null), 3000)
      }
    } catch {
      setSaveMsg({ type: 'error', text: 'Network error. Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  const uploadFile = async (file: File, type: 'logo' | 'favicon') => {
    setUploadError(null)
    const setter = type === 'logo' ? setUploadingLogo : setUploadingFavicon
    setter(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('type', type)
      const res = await fetch('/api/admin/upload-asset', { method: 'POST', body: formData })
      const data = await res.json()
      if (!res.ok || data.error) {
        setUploadError(data.error || 'Upload failed')
      } else {
        update(type === 'logo' ? 'logo_url' : 'favicon_url', data.url)
      }
    } catch {
      setUploadError('Upload failed — network error')
    } finally {
      setter(false)
    }
  }

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'identity',   label: 'Institute Identity', icon: '🏫' },
    { id: 'branding',   label: 'Branding',           icon: '🎨' },
    { id: 'portal',     label: 'Student Portal',     icon: '📣' },
    { id: 'admissions', label: 'Admissions',         icon: '📋' },
    { id: 'contact',    label: 'Contact & Social',   icon: '🌐' },
    { id: 'academic',   label: 'Academic',           icon: '📅' },
    { id: 'features',   label: 'Features',           icon: '🔧' },
    { id: 'seo',        label: 'SEO',                icon: '🔍' },
    { id: 'system',     label: 'System',             icon: '⚠️' },
  ]

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
    </div>
  )

  if (!settings) return (
    <div className="p-6 space-y-2">
      <p className="text-red-600 font-medium">Failed to load settings.</p>
      <p className="text-sm text-gray-500">Please make sure you are logged in as an admin and try refreshing the page.</p>
      <button
        onClick={() => {
          setLoading(true)
          fetch('/api/admin/get-settings').then(r => r.json()).then(data => { if (data && !data.error) setSettings(data) }).catch(console.error).finally(() => setLoading(false))
        }}
        className="mt-2 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition"
      >Try Again</button>
    </div>
  )

  const deadlinePassed = settings.admission_deadline
    ? new Date() > new Date(settings.admission_deadline + 'T23:59:59')
    : false

  const openBatchIds = settings.admission_open_batches || []

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
          <p className="text-sm text-gray-500 mt-1">Manage your institute configuration</p>
        </div>
        <button
          onClick={save}
          disabled={saving}
          className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>

      {saveMsg && (
        <div className={`p-4 rounded-lg text-sm font-medium ${
          saveMsg.type === 'success' ? 'bg-green-50 text-green-800 border border-green-200' : 'bg-red-50 text-red-800 border border-red-200'
        }`}>
          {saveMsg.type === 'success' ? '✅' : '❌'} {saveMsg.text}
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-1 overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <span>{tab.icon}</span> {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-6">

        {/* ── TAB: IDENTITY ── */}
        {activeTab === 'identity' && (
          <>
            <SectionTitle>Institute Identity</SectionTitle>
            <Field label="Institute Name" hint="Shown in header, emails, and student portal">
              <input className={inputCls} value={settings.name || ''} onChange={e => update('name', e.target.value)} placeholder="Your Institute Name" />
            </Field>
            <Field label="Tagline" hint="Short description shown below the institute name">
              <input className={inputCls} value={settings.tagline || ''} onChange={e => update('tagline', e.target.value)} placeholder="Excellence in Education" />
            </Field>
            <Field label="About Text" hint="Shown on landing page 'About Us' section">
              <textarea className={inputCls + ' h-28 resize-none'} value={settings.about_text || ''} onChange={e => update('about_text', e.target.value)} placeholder="Tell students about your institute…" />
            </Field>
            <Field label="Institute Logo" hint="Recommended: 200×60px PNG or SVG">
              <div className="flex items-center gap-4">
                {settings.logo_url && (
                  <img src={settings.logo_url} alt="Logo" className="h-12 w-auto rounded border border-gray-200 p-1 bg-gray-50" />
                )}
                <label className={`cursor-pointer px-4 py-2 text-sm rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors ${uploadingLogo ? 'opacity-50 pointer-events-none' : ''}`}>
                  {uploadingLogo ? 'Uploading…' : settings.logo_url ? 'Replace Logo' : 'Upload Logo'}
                  <input type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) uploadFile(f, 'logo'); e.target.value = '' }} />
                </label>
                {settings.logo_url && (
                  <button onClick={() => update('logo_url', '')} className="text-sm text-red-500 hover:text-red-700">Remove</button>
                )}
              </div>
              {uploadError && <p className="text-xs text-red-500 mt-1">{uploadError}</p>}
            </Field>
            <Field label="Favicon" hint="32×32px ICO or PNG — shown in browser tab">
              <div className="flex items-center gap-4">
                {settings.favicon_url && (
                  <img src={settings.favicon_url} alt="Favicon" className="h-8 w-8 rounded border border-gray-200 bg-gray-50" />
                )}
                <label className={`cursor-pointer px-4 py-2 text-sm rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors ${uploadingFavicon ? 'opacity-50 pointer-events-none' : ''}`}>
                  {uploadingFavicon ? 'Uploading…' : settings.favicon_url ? 'Replace Favicon' : 'Upload Favicon'}
                  <input type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) uploadFile(f, 'favicon'); e.target.value = '' }} />
                </label>
                {settings.favicon_url && (
                  <button onClick={() => update('favicon_url', '')} className="text-sm text-red-500 hover:text-red-700">Remove</button>
                )}
              </div>
            </Field>
          </>
        )}

        {/* ── TAB: BRANDING ── */}
        {activeTab === 'branding' && (
          <>
            <SectionTitle>Branding &amp; Appearance</SectionTitle>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Field label="Primary Color" hint="Main accent color used for buttons and highlights">
                <div className="flex items-center gap-3">
                  <input type="color" value={settings.primary_color || '#2563eb'} onChange={e => update('primary_color', e.target.value)} className="h-10 w-16 rounded border border-gray-300 cursor-pointer" />
                  <input className={inputCls + ' font-mono'} value={settings.primary_color || ''} onChange={e => update('primary_color', e.target.value)} placeholder="#2563eb" />
                </div>
              </Field>
              <Field label="Secondary Color" hint="Used for secondary buttons and accents">
                <div className="flex items-center gap-3">
                  <input type="color" value={settings.secondary_color || '#64748b'} onChange={e => update('secondary_color', e.target.value)} className="h-10 w-16 rounded border border-gray-300 cursor-pointer" />
                  <input className={inputCls + ' font-mono'} value={settings.secondary_color || ''} onChange={e => update('secondary_color', e.target.value)} placeholder="#64748b" />
                </div>
              </Field>
              <Field label="Accent Color" hint="3rd brand color — used for CTAs, badges, and highlights">
                <div className="flex items-center gap-3">
                  <input type="color" value={settings.accent_color || '#f59e0b'} onChange={e => update('accent_color', e.target.value)} className="h-10 w-16 rounded border border-gray-300 cursor-pointer" />
                  <input className={inputCls + ' font-mono'} value={settings.accent_color || ''} onChange={e => update('accent_color', e.target.value)} placeholder="#f59e0b" />
                </div>
              </Field>
              <Field label="Text Color" hint="Default body text color across the app">
                <div className="flex items-center gap-3">
                  <input type="color" value={settings.text_color || '#111827'} onChange={e => update('text_color', e.target.value)} className="h-10 w-16 rounded border border-gray-300 cursor-pointer" />
                  <input className={inputCls + ' font-mono'} value={settings.text_color || ''} onChange={e => update('text_color', e.target.value)} placeholder="#111827" />
                </div>
              </Field>
              <Field label="Background Color" hint="Main page background color">
                <div className="flex items-center gap-3">
                  <input type="color" value={settings.background_color || '#f9fafb'} onChange={e => update('background_color', e.target.value)} className="h-10 w-16 rounded border border-gray-300 cursor-pointer" />
                  <input className={inputCls + ' font-mono'} value={settings.background_color || ''} onChange={e => update('background_color', e.target.value)} placeholder="#f9fafb" />
                </div>
              </Field>
            </div>
            <Field label="Custom CSS" hint="Advanced: inject custom styles into the app. Use with caution.">
              <textarea
                className={inputCls + ' h-40 resize-y font-mono text-xs'}
                value={settings.custom_css || ''}
                onChange={e => update('custom_css', e.target.value)}
                placeholder="/* your custom CSS here */"
              />
            </Field>
          </>
        )}

        {/* ── TAB: STUDENT PORTAL ── */}
        {activeTab === 'portal' && (
          <>
            <SectionTitle>Student Portal</SectionTitle>
            <Field label="Student Login Screen Message" hint="Shown below the login form on the student login page">
              <textarea className={inputCls + ' h-20 resize-none'} value={settings.student_login_message || ''} onChange={e => update('student_login_message', e.target.value)} placeholder="Welcome back! Login to access your portal." />
            </Field>
            <Field label="Student Portal Notice" hint="Persistent banner shown inside the student dashboard">
              <textarea className={inputCls + ' h-20 resize-none'} value={settings.student_portal_notice || ''} onChange={e => update('student_portal_notice', e.target.value)} placeholder="e.g. Exams starting from 15th June — stay prepared!" />
            </Field>
            <Field label="Marquee / Ticker Text" hint="Scrolling announcement text shown at top of student portal">
              <div className="flex gap-3 items-start">
                <textarea className={inputCls + ' h-16 resize-none flex-1'} value={settings.marquee_text || ''} onChange={e => update('marquee_text', e.target.value)} placeholder="Important notice: Fee due date is 30th May" />
                <Toggle label="Enable" checked={settings.marquee_enabled} onChange={v => update('marquee_enabled', v)} />
              </div>
            </Field>
            <hr className="border-gray-100" />
            <SectionTitle>Landing Page Content</SectionTitle>
            <Toggle label="Show Public Landing Page" checked={settings.landing_page_enabled} onChange={v => update('landing_page_enabled', v)} />
            <Field label="Hero Title" hint="Main headline on the landing page">
              <input className={inputCls} value={settings.landing_hero_title || ''} onChange={e => update('landing_hero_title', e.target.value)} placeholder="Welcome to Your Institute" />
            </Field>
            <Field label="Hero Subtitle">
              <input className={inputCls} value={settings.landing_hero_subtitle || ''} onChange={e => update('landing_hero_subtitle', e.target.value)} placeholder="Premier coaching for competitive exams" />
            </Field>
            <Field label="Hero CTA Button Text">
              <input className={inputCls} value={settings.landing_hero_cta_text || ''} onChange={e => update('landing_hero_cta_text', e.target.value)} placeholder="Student Login" />
            </Field>
            <Field
              label="Landing Page Features (JSON)"
              hint='Array of feature cards. Each: { "icon": "📚", "title": "Exams", "description": "Track your results" }'
            >
              <textarea
                className={`${inputCls} h-36 resize-y font-mono text-xs ${
                  jsonErrors.landing_features_json ? 'border-red-400 ring-1 ring-red-400' : ''
                }`}
                defaultValue={JSON.stringify(settings.landing_features_json || [], null, 2)}
                onChange={e => updateJson('landing_features_json', e.target.value)}
              />
              {jsonErrors.landing_features_json && (
                <p className="text-xs text-red-500 mt-1">{jsonErrors.landing_features_json}</p>
              )}
            </Field>
            <Field
              label="Testimonials (JSON)"
              hint='Array of testimonials. Each: { "name": "Ravi K.", "text": "Great coaching!", "rating": 5 }'
            >
              <textarea
                className={`${inputCls} h-36 resize-y font-mono text-xs ${
                  jsonErrors.testimonials_json ? 'border-red-400 ring-1 ring-red-400' : ''
                }`}
                defaultValue={JSON.stringify(settings.testimonials_json || [], null, 2)}
                onChange={e => updateJson('testimonials_json', e.target.value)}
              />
              {jsonErrors.testimonials_json && (
                <p className="text-xs text-red-500 mt-1">{jsonErrors.testimonials_json}</p>
              )}
            </Field>
            <Field label="Results Visibility">
              <select className={inputCls} value={settings.results_visibility || 'students-only'} onChange={e => update('results_visibility', e.target.value)}>
                <option value="students-only">Students Only (logged in)</option>
                <option value="public">Public (anyone)</option>
                <option value="disabled">Disabled (hidden from everyone)</option>
              </select>
            </Field>
          </>
        )}

        {/* ── TAB: ADMISSIONS ── */}
        {activeTab === 'admissions' && (
          <>
            <SectionTitle>Admission Control</SectionTitle>

            {/* Master toggle */}
            <div className={`rounded-xl border-2 p-5 flex items-center justify-between transition-colors ${
              settings.admission_open && !deadlinePassed
                ? 'border-emerald-400 bg-emerald-50'
                : 'border-gray-200 bg-gray-50'
            }`}>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`h-2.5 w-2.5 rounded-full ${
                    settings.admission_open && !deadlinePassed ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'
                  }`} />
                  <p className={`font-semibold text-base ${
                    settings.admission_open && !deadlinePassed ? 'text-emerald-800' : 'text-gray-700'
                  }`}>
                    {settings.admission_open && !deadlinePassed ? 'Admissions are OPEN' : 'Admissions are CLOSED'}
                  </p>
                </div>
                <p className="text-sm text-gray-500">
                  {settings.admission_open && !deadlinePassed
                    ? 'The "Apply Now" button and enquiry form are visible on your landing page.'
                    : 'The admission form is hidden. The closed message below will appear instead.'}
                </p>
                {deadlinePassed && settings.admission_open && (
                  <p className="text-xs text-amber-600 mt-1 font-medium">⏰ Deadline has passed — form is auto-hidden even though toggle is on.</p>
                )}
              </div>
              <Toggle
                label=""
                checked={settings.admission_open}
                onChange={v => update('admission_open', v)}
              />
            </div>

            {/* Admission Closed Message — always visible so admin can pre-fill */}
            <Field
              label="Admission Closed Message"
              hint="Shown on the landing page in place of the Apply Now button when admissions are closed. Leave blank to show nothing."
            >
              <textarea
                className={inputCls + ' h-20 resize-none'}
                value={settings.admission_closed_message || ''}
                onChange={e => update('admission_closed_message', e.target.value)}
                placeholder="Admissions for the current batch are closed. Check back in July 2026 for the next intake."
              />
              {settings.admission_closed_message && !settings.admission_open && (
                <p className="text-xs text-blue-600 mt-1">ℹ️ This message is currently visible to visitors on your landing page.</p>
              )}
              {settings.admission_closed_message && settings.admission_open && !deadlinePassed && (
                <p className="text-xs text-gray-400 mt-1">Message saved — will show when you close admissions.</p>
              )}
            </Field>

            {settings.admission_open && (
              <>
                <hr className="border-gray-100" />
                <SectionTitle>Admission Deadline</SectionTitle>
                <Field label="Auto-close Date" hint="After this date the form hides automatically — even if the toggle above is ON. Leave blank for no deadline.">
                  <div className="flex items-center gap-3">
                    <input
                      type="date"
                      className={inputCls + ' max-w-xs'}
                      value={settings.admission_deadline || ''}
                      onChange={e => update('admission_deadline', e.target.value)}
                    />
                    {settings.admission_deadline && (
                      <button
                        type="button"
                        onClick={() => update('admission_deadline', '')}
                        className="text-sm text-red-500 hover:text-red-700 transition"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  {settings.admission_deadline && !deadlinePassed && (
                    <p className="text-xs text-emerald-600 mt-1">
                      ✅ Admissions will auto-close after {new Date(settings.admission_deadline).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.
                    </p>
                  )}
                  {deadlinePassed && (
                    <p className="text-xs text-red-500 mt-1">
                      ⏰ This date has already passed — admissions are effectively closed.
                    </p>
                  )}
                </Field>

                <hr className="border-gray-100" />
                <SectionTitle>Open Batches</SectionTitle>
                <div className="text-sm text-gray-500 space-y-1">
                  <p>Choose which batches are currently accepting admissions. Enquiry form will show <strong>only</strong> selected batches.</p>
                  <p className="text-xs">Leave all <em>unselected</em> to show every batch (useful when all batches are open).</p>
                </div>

                {allBatches.length === 0 ? (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-700">
                    ⚠️ No batches found. <a href="/dashboard/admin/batches" className="underline font-medium">Create batches first →</a>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-gray-400">
                        {openBatchIds.length === 0
                          ? `All ${allBatches.length} batches will be shown`
                          : `${openBatchIds.length} of ${allBatches.length} selected`}
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => update('admission_open_batches', [])}
                          className="text-xs px-2.5 py-1 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 transition"
                        >
                          Show All
                        </button>
                        <button
                          type="button"
                          onClick={() => update('admission_open_batches', allBatches.map(b => b.id))}
                          className="text-xs px-2.5 py-1 rounded-lg border border-blue-300 text-blue-600 hover:bg-blue-50 transition"
                        >
                          Select All
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {allBatches.map(batch => {
                        const isChecked = openBatchIds.includes(batch.id)
                        return (
                          <label
                            key={batch.id}
                            className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 cursor-pointer transition-colors ${
                              isChecked
                                ? 'border-blue-500 bg-blue-50'
                                : openBatchIds.length === 0
                                  ? 'border-emerald-300 bg-emerald-50'
                                  : 'border-gray-200 bg-white hover:border-gray-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleOpenBatch(batch.id)}
                              className="h-4 w-4 rounded text-blue-600"
                            />
                            <span className="text-sm font-medium text-gray-800">{batch.name}</span>
                            {openBatchIds.length === 0 && (
                              <span className="ml-auto text-[10px] px-1.5 py-0.5 bg-emerald-200 text-emerald-700 rounded-full font-semibold">open</span>
                            )}
                          </label>
                        )
                      })}
                    </div>
                  </>
                )}

                <hr className="border-gray-100" />
                <SectionTitle>Form Note</SectionTitle>
                <Field
                  label="Custom Note (shown inside the form)"
                  hint="E.g. seat availability, last date reminder, contact info. Shown as a highlighted banner inside the enquiry form."
                >
                  <textarea
                    className={inputCls + ' h-20 resize-none'}
                    value={settings.admission_note || ''}
                    onChange={e => update('admission_note', e.target.value)}
                    placeholder="e.g. Only 5 seats left in 11th NEET batch! Last date to apply: 30th May."
                  />
                </Field>
              </>
            )}
          </>
        )}

        {/* ── TAB: CONTACT & SOCIAL ── */}
        {activeTab === 'contact' && (
          <>
            <SectionTitle>Primary Contact Information</SectionTitle>
            <p className="text-xs text-gray-400">Used in the admin panel header and system emails.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Field label="Address">
                <textarea className={inputCls + ' h-20 resize-none'} value={settings.address || ''} onChange={e => update('address', e.target.value)} placeholder="123, Education Hub, Your City" />
              </Field>
              <div className="space-y-4">
                <Field label="Phone">
                  <input className={inputCls} value={settings.phone || ''} onChange={e => update('phone', e.target.value)} placeholder="+91 98765 43210" />
                </Field>
                <Field label="Email">
                  <input className={inputCls} type="email" value={settings.email || ''} onChange={e => update('email', e.target.value)} placeholder="info@yourinstitute.com" />
                </Field>
              </div>
            </div>
            <Field label="Website URL">
              <input className={inputCls} value={settings.website || ''} onChange={e => update('website', e.target.value)} placeholder="https://yourinstitute.com" />
            </Field>
            <Field label="Footer Text" hint="Copyright or custom note shown in the app footer">
              <input className={inputCls} value={settings.footer_text || ''} onChange={e => update('footer_text', e.target.value)} placeholder="© 2026 Your Institute. All rights reserved." />
            </Field>
            <hr className="border-gray-100" />
            <SectionTitle>Public / Landing Page Contact</SectionTitle>
            <p className="text-xs text-gray-400">Shown on the public landing page. Leave blank to use primary contact above.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Public Contact Phone">
                <input className={inputCls} value={settings.contact_phone || ''} onChange={e => update('contact_phone', e.target.value)} placeholder="+91 98765 43210" />
              </Field>
              <Field label="Public Contact Email">
                <input className={inputCls} type="email" value={settings.contact_email || ''} onChange={e => update('contact_email', e.target.value)} placeholder="admissions@yourinstitute.com" />
              </Field>
            </div>
            <hr className="border-gray-100" />
            <SectionTitle>Social Links</SectionTitle>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Instagram">
                <input className={inputCls} value={settings.instagram_url || ''} onChange={e => update('instagram_url', e.target.value)} placeholder="https://instagram.com/…" />
              </Field>
              <Field label="YouTube">
                <input className={inputCls} value={settings.youtube_url || ''} onChange={e => update('youtube_url', e.target.value)} placeholder="https://youtube.com/…" />
              </Field>
              <Field label="Facebook">
                <input className={inputCls} value={settings.facebook_url || ''} onChange={e => update('facebook_url', e.target.value)} placeholder="https://facebook.com/…" />
              </Field>
              <Field label="WhatsApp Number" hint="With country code — used for WhatsApp chat widget">
                <input className={inputCls} value={settings.whatsapp_number || ''} onChange={e => update('whatsapp_number', e.target.value)} placeholder="+919876543210" />
              </Field>
            </div>
          </>
        )}

        {/* ── TAB: ACADEMIC ── */}
        {activeTab === 'academic' && (
          <>
            <SectionTitle>Academic Configuration</SectionTitle>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Field label="Academic Year">
                <input className={inputCls} value={settings.academic_year || ''} onChange={e => update('academic_year', e.target.value)} placeholder="2025-26" />
              </Field>
              <Field label="Timezone">
                <select className={inputCls} value={settings.timezone || 'Asia/Kolkata'} onChange={e => update('timezone', e.target.value)}>
                  <option value="Asia/Kolkata">IST — Asia/Kolkata (UTC+5:30)</option>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">Eastern Time</option>
                  <option value="America/Los_Angeles">Pacific Time</option>
                  <option value="Europe/London">GMT London</option>
                  <option value="Asia/Dubai">Gulf Standard Time</option>
                </select>
              </Field>
              <Field label="Date Format" hint="How dates are displayed across the app">
                <select className={inputCls} value={settings.date_format || 'DD/MM/YYYY'} onChange={e => update('date_format', e.target.value)}>
                  {DATE_FORMATS.map(f => (<option key={f.value} value={f.value}>{f.label}</option>))}
                </select>
              </Field>
              <Field label="Language">
                <select className={inputCls} value={settings.language || 'en'} onChange={e => update('language', e.target.value)}>
                  {LANGUAGES.map(l => (<option key={l.value} value={l.value}>{l.label}</option>))}
                </select>
              </Field>
              <Field label="Fee Currency">
                <select className={inputCls} value={settings.fee_currency || 'INR'} onChange={e => {
                  const map: Record<string, string> = { INR: '₹', USD: '$', EUR: '€', GBP: '£', AED: 'AED' }
                  update('fee_currency', e.target.value)
                  update('fee_currency_symbol', map[e.target.value] || e.target.value)
                }}>
                  <option value="INR">INR — Indian Rupee (₹)</option>
                  <option value="USD">USD — US Dollar ($)</option>
                  <option value="EUR">EUR — Euro (€)</option>
                  <option value="GBP">GBP — British Pound (£)</option>
                  <option value="AED">AED — UAE Dirham</option>
                </select>
              </Field>
            </div>
            <Field label="Working Days">
              <div className="flex flex-wrap gap-2 mt-1">
                {DAYS.map(day => (
                  <button key={day} type="button" onClick={() => toggleDay(day)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      (settings.working_days || []).includes(day)
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}>
                    {day.slice(0, 3)}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Allow Student Self-Registration">
              <Toggle label="Enable self-registration" checked={settings.allow_student_self_register} onChange={v => update('allow_student_self_register', v)} />
            </Field>
          </>
        )}

        {/* ── TAB: FEATURES ── */}
        {activeTab === 'features' && (
          <>
            <SectionTitle>Feature Flags</SectionTitle>
            <p className="text-sm text-gray-500">Toggle entire sections on/off for both admin and student portals.</p>
            <div className="space-y-1 divide-y divide-gray-100">
              {([
                ['feature_timetable',    'Timetable',          'Weekly schedule view for students and admins'],
                ['feature_exams',        'Exams & Results',    'Exam management, marks entry, and result viewing'],
                ['feature_resources',    'Study Resources',    'File uploads and study materials section'],
                ['feature_announcements','Announcements',      'Broadcast messages to all students'],
                ['feature_attendance',   'Attendance Tracking','Daily attendance marking and reports'],
                ['feature_fees',         'Fee Management',     'Fee records, installments, and payment tracking'],
              ] as [keyof Settings, string, string][]).map(([key, label, desc]) => (
                <div key={key} className="flex items-center justify-between py-4">
                  <div>
                    <p className="text-sm font-medium text-gray-800">{label}</p>
                    <p className="text-xs text-gray-500">{desc}</p>
                  </div>
                  <Toggle label="" checked={settings[key] as boolean} onChange={v => update(key, v)} />
                </div>
              ))}
            </div>
          </>
        )}

        {/* ── TAB: SEO ── */}
        {activeTab === 'seo' && (
          <>
            <SectionTitle>Search Engine Optimisation</SectionTitle>
            <p className="text-sm text-gray-500">Controls how your landing page appears in Google and social link previews.</p>
            <Field label="SEO Title" hint="Recommended: 50–60 chars">
              <input className={inputCls} value={settings.seo_title || ''} onChange={e => update('seo_title', e.target.value)} placeholder="Your Institute — Premier Coaching for JEE & NEET" maxLength={70} />
              <p className="text-xs text-gray-400 mt-1">{(settings.seo_title || '').length}/70 characters</p>
            </Field>
            <Field label="SEO Description" hint="Recommended: 150–160 chars">
              <textarea className={inputCls + ' h-24 resize-none'} value={settings.seo_description || ''} onChange={e => update('seo_description', e.target.value)} placeholder="Join thousands of students achieving their goals at Your Institute." maxLength={200} />
              <p className="text-xs text-gray-400 mt-1">{(settings.seo_description || '').length}/200 characters</p>
            </Field>
            <Field label="OG Image URL" hint="1200×630px — shown when page is shared on WhatsApp, Twitter, Facebook">
              <input className={inputCls} value={settings.og_image_url || ''} onChange={e => update('og_image_url', e.target.value)} placeholder="https://yourinstitute.com/og-image.png" />
              {settings.og_image_url && (<img src={settings.og_image_url} alt="OG preview" className="mt-2 h-24 w-auto rounded border border-gray-200 object-cover" />)}
            </Field>
            <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
              <p className="font-medium">💡 SEO Preview</p>
              <div className="mt-2 p-3 bg-white rounded border border-gray-200 space-y-0.5">
                <p className="text-blue-700 text-sm font-medium truncate">{settings.seo_title || settings.name || 'Your Institute'}</p>
                <p className="text-green-700 text-xs">{settings.website || 'https://yourinstitute.com'}</p>
                <p className="text-gray-600 text-xs line-clamp-2">{settings.seo_description || 'No description set yet.'}</p>
              </div>
            </div>
          </>
        )}

        {/* ── TAB: SYSTEM ── */}
        {activeTab === 'system' && (
          <>
            <SectionTitle>Maintenance Mode</SectionTitle>
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
              ⚠️ When maintenance mode is ON, all non-admin users see a maintenance screen instead of the portal.
            </div>
            <Toggle label="Enable Maintenance Mode" checked={settings.maintenance_mode} onChange={v => update('maintenance_mode', v)} />
            {settings.maintenance_mode && (
              <Field label="Maintenance Message">
                <textarea className={inputCls + ' h-20 resize-none'} value={settings.maintenance_message || ''} onChange={e => update('maintenance_message', e.target.value)} placeholder="We are currently under maintenance. We'll be back shortly!" />
              </Field>
            )}
            <hr className="border-gray-100" />
            <SectionTitle>Onboarding Status</SectionTitle>
            <p className="text-sm text-gray-500">Read-only — tracks initial setup wizard progress.</p>
            <div className="flex items-center gap-4 p-4 bg-gray-50 border border-gray-200 rounded-lg">
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                settings.onboarding_completed ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
              }`}>{settings.onboarding_completed ? '✅ Completed' : '⏳ In Progress'}</span>
              <p className="text-sm text-gray-600">Step <span className="font-semibold">{settings.onboarding_step ?? 0}</span> completed</p>
              {!settings.onboarding_completed && (
                <button
                  type="button"
                  onClick={() => { update('onboarding_completed', true); update('onboarding_step', 5) }}
                  className="ml-auto text-xs px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                >Mark as Complete</button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Bottom save bar */}
      <div className="flex items-center justify-between pt-2">
        {saveMsg ? (
          <span className={`text-sm font-medium ${saveMsg.type === 'success' ? 'text-green-600' : 'text-red-600'}`}>
            {saveMsg.type === 'success' ? '✅' : '❌'} {saveMsg.text}
          </span>
        ) : <span />}
        <button onClick={save} disabled={saving}
          className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors">
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </div>
  )
}

// ─── Helper components ───────────────────────────────────────────

const inputCls = 'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white'

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-base font-semibold text-gray-900 border-b border-gray-100 pb-2">{children}</h2>
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-gray-700">{label}</label>
      {hint && <p className="text-xs text-gray-400">{hint}</p>}
      {children}
    </div>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-3 cursor-pointer select-none">
      <div
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors ${checked ? 'bg-blue-600' : 'bg-gray-300'}`}
      >
        <div className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
      </div>
      {label && <span className="text-sm text-gray-700">{label}</span>}
    </label>
  )
}
