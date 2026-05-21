'use client'

import { useState, useEffect, useCallback } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type Tab = 'identity' | 'branding' | 'portal' | 'contact' | 'academic' | 'features' | 'system'

interface Settings {
  id: string
  name: string
  tagline: string
  logo_url: string
  favicon_url: string
  about_text: string
  primary_color: string
  secondary_color: string
  custom_css: string
  student_login_message: string
  student_portal_notice: string
  marquee_text: string
  marquee_enabled: boolean
  admission_open: boolean
  admission_form_url: string
  results_visibility: string
  landing_hero_title: string
  landing_hero_subtitle: string
  landing_hero_cta_text: string
  landing_page_enabled: boolean
  address: string
  phone: string
  email: string
  website: string
  instagram_url: string
  youtube_url: string
  facebook_url: string
  whatsapp_number: string
  footer_text: string
  academic_year: string
  timezone: string
  working_days: string[]
  fee_currency: string
  fee_currency_symbol: string
  allow_student_self_register: boolean
  feature_timetable: boolean
  feature_exams: boolean
  feature_resources: boolean
  feature_announcements: boolean
  feature_attendance: boolean
  feature_fees: boolean
  maintenance_mode: boolean
  maintenance_message: string
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export default function SettingsPage() {
  const { refreshConfig } = useGlobalConfig()
  const [activeTab, setActiveTab] = useState<Tab>('identity')
  const [settings, setSettings] = useState<Settings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [uploadingFavicon, setUploadingFavicon] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)

  useEffect(() => {
    // Use the dedicated GET endpoint (has proper admin auth check)
    fetch('/api/admin/get-settings')
      .then(r => r.json())
      .then(data => {
        if (data && !data.error) {
          if (typeof data.working_days === 'string') {
            try { data.working_days = JSON.parse(data.working_days) } catch { data.working_days = [] }
          }
          if (!Array.isArray(data.working_days)) data.working_days = []
          setSettings(data)
        } else {
          console.error('[Settings] load error:', data?.error)
        }
      })
      .catch(err => console.error('[Settings] fetch failed:', err))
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

  const save = async () => {
    if (!settings) return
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
        setSettings(data)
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
    { id: 'identity', label: 'Institute Identity', icon: '🏫' },
    { id: 'branding', label: 'Branding', icon: '🎨' },
    { id: 'portal', label: 'Student Portal', icon: '📣' },
    { id: 'contact', label: 'Contact & Social', icon: '🌐' },
    { id: 'academic', label: 'Academic', icon: '📅' },
    { id: 'features', label: 'Features', icon: '🔧' },
    { id: 'system', label: 'System', icon: '⚠️' },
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
        onClick={() => { setLoading(true); fetch('/api/admin/get-settings').then(r => r.json()).then(data => { if (data && !data.error) setSettings(data) }).catch(console.error).finally(() => setLoading(false)) }}
        className="mt-2 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition"
      >Try Again</button>
    </div>
  )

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

      {/* Save message */}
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

        {/* ── TAB 1: IDENTITY ── */}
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

            {/* Logo Upload */}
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

            {/* Favicon Upload */}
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

        {/* ── TAB 2: BRANDING ── */}
        {activeTab === 'branding' && (
          <>
            <SectionTitle>Branding & Appearance</SectionTitle>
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

        {/* ── TAB 3: STUDENT PORTAL ── */}
        {activeTab === 'portal' && (
          <>
            <SectionTitle>Student Portal & Landing Page</SectionTitle>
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

            <hr className="border-gray-100" />
            <SectionTitle>Admissions</SectionTitle>
            <div className="flex items-center gap-6">
              <Toggle label="Admissions Open" checked={settings.admission_open} onChange={v => update('admission_open', v)} />
            </div>
            <Field label="Admission Form URL" hint="External link to your admission form (Google Form, etc.)">
              <input className={inputCls} value={settings.admission_form_url || ''} onChange={e => update('admission_form_url', e.target.value)} placeholder="https://forms.google.com/…" />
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

        {/* ── TAB 4: CONTACT & SOCIAL ── */}
        {activeTab === 'contact' && (
          <>
            <SectionTitle>Contact Information</SectionTitle>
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
              <Field label="WhatsApp Number" hint="Number for WhatsApp chat widget (with country code)">
                <input className={inputCls} value={settings.whatsapp_number || ''} onChange={e => update('whatsapp_number', e.target.value)} placeholder="+919876543210" />
              </Field>
            </div>
          </>
        )}

        {/* ── TAB 5: ACADEMIC ── */}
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
            <Field label="Working Days" hint="Days shown as active in attendance calendar">
              <div className="flex flex-wrap gap-2 mt-1">
                {DAYS.map(day => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      (settings.working_days || []).includes(day)
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {day.slice(0, 3)}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Allow Student Self-Registration" hint="Students can sign themselves up without admin creating their account">
              <Toggle label="Enable self-registration" checked={settings.allow_student_self_register} onChange={v => update('allow_student_self_register', v)} />
            </Field>
          </>
        )}

        {/* ── TAB 6: FEATURES ── */}
        {activeTab === 'features' && (
          <>
            <SectionTitle>Feature Flags</SectionTitle>
            <p className="text-sm text-gray-500">Toggle entire sections on/off for both admin and student portals.</p>
            <div className="space-y-1 divide-y divide-gray-100">
              {([
                ['feature_timetable', 'Timetable', 'Weekly schedule view for students and admins'],
                ['feature_exams', 'Exams & Results', 'Exam management, marks entry, and result viewing'],
                ['feature_resources', 'Study Resources', 'File uploads and study materials section'],
                ['feature_announcements', 'Announcements', 'Broadcast messages to all students'],
                ['feature_attendance', 'Attendance Tracking', 'Daily attendance marking and reports'],
                ['feature_fees', 'Fee Management', 'Fee records, installments, and payment tracking'],
              ] as [keyof Settings, string, string][]).map(([key, label, desc]) => (
                <div key={key} className="flex items-center justify-between py-4">
                  <div>
                    <p className="text-sm font-medium text-gray-800">{label}</p>
                    <p className="text-xs text-gray-500">{desc}</p>
                  </div>
                  <Toggle
                    label=""
                    checked={settings[key] as boolean}
                    onChange={v => update(key, v)}
                  />
                </div>
              ))}
            </div>
          </>
        )}

        {/* ── TAB 7: SYSTEM ── */}
        {activeTab === 'system' && (
          <>
            <SectionTitle>Maintenance Mode</SectionTitle>
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
              ⚠️ When maintenance mode is ON, all non-admin users see a maintenance screen instead of the portal.
            </div>
            <Toggle
              label="Enable Maintenance Mode"
              checked={settings.maintenance_mode}
              onChange={v => update('maintenance_mode', v)}
            />
            {settings.maintenance_mode && (
              <Field label="Maintenance Message" hint="Message shown to students during maintenance">
                <textarea className={inputCls + ' h-20 resize-none'} value={settings.maintenance_message || ''} onChange={e => update('maintenance_message', e.target.value)} placeholder="We are currently under maintenance. We'll be back shortly!" />
              </Field>
            )}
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
        <button
          onClick={save}
          disabled={saving}
          className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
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
