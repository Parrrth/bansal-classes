'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import type { TenantConfig } from '@/context/GlobalConfigContext'
import type { SaveStatus, SettingsTab } from '@/types/settings'
import {
  Building2, Palette, Users, Phone, GraduationCap,
  ToggleLeft, Shield, Save, CheckCircle, AlertCircle,
  Eye, EyeOff, Loader2, Download, Upload, ImageIcon,
} from 'lucide-react'

// ─── Tab config ───────────────────────────────────────────────────────────────
const TABS: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
  { id: 'identity',       label: 'Institute Identity', icon: <Building2 size={16} /> },
  { id: 'branding',       label: 'Branding',           icon: <Palette size={16} /> },
  { id: 'student-portal', label: 'Student Portal',     icon: <Users size={16} /> },
  { id: 'contact',        label: 'Contact & Social',   icon: <Phone size={16} /> },
  { id: 'academic',       label: 'Academic',           icon: <GraduationCap size={16} /> },
  { id: 'features',       label: 'Feature Flags',      icon: <ToggleLeft size={16} /> },
  { id: 'system',         label: 'System',             icon: <Shield size={16} /> },
]

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const CURRENCIES = [
  { code: 'INR', symbol: '\u20b9', label: 'Indian Rupee (\u20b9)' },
  { code: 'USD', symbol: '$',      label: 'US Dollar ($)' },
  { code: 'GBP', symbol: '\u00a3', label: 'British Pound (\u00a3)' },
  { code: 'AED', symbol: '\u062f.\u0625', label: 'UAE Dirham' },
]

const TIMEZONES = [
  { value: 'Asia/Kolkata',        label: 'IST \u2014 Asia/Kolkata (UTC+5:30)' },
  { value: 'UTC',                 label: 'UTC' },
  { value: 'America/New_York',    label: 'EST \u2014 America/New_York' },
  { value: 'America/Los_Angeles', label: 'PST \u2014 America/Los_Angeles' },
  { value: 'Europe/London',       label: 'GMT \u2014 Europe/London' },
  { value: 'Asia/Dubai',          label: 'GST \u2014 Asia/Dubai (UTC+4)' },
]

// ─── Sub-components ───────────────────────────────────────────────────────────
function FieldLabel({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-1">
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">{children}</label>
      {hint && <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{hint}</p>}
    </div>
  )
}

function Input({ value, onChange, placeholder, type = 'text', disabled }: {
  value: string; onChange: (v: string) => void
  placeholder?: string; type?: string; disabled?: boolean
}) {
  return (
    <input
      type={type} value={value} onChange={e => onChange(e.target.value)}
      placeholder={placeholder} disabled={disabled}
      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700
        bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100
        text-sm focus:outline-none focus:ring-2 focus:ring-primary/40
        disabled:opacity-50 disabled:cursor-not-allowed
        placeholder:text-gray-400 dark:placeholder:text-gray-500 transition"
    />
  )
}

function Textarea({ value, onChange, placeholder, rows = 3 }: {
  value: string; onChange: (v: string) => void; placeholder?: string; rows?: number
}) {
  return (
    <textarea
      value={value} onChange={e => onChange(e.target.value)}
      placeholder={placeholder} rows={rows}
      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700
        bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100
        text-sm focus:outline-none focus:ring-2 focus:ring-primary/40
        placeholder:text-gray-400 dark:placeholder:text-gray-500 resize-none transition"
    />
  )
}

function Toggle({ checked, onChange, label }: {
  checked: boolean; onChange: (v: boolean) => void; label?: string
}) {
  return (
    <label className="flex items-center gap-3 cursor-pointer select-none">
      <div
        role="switch" aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-6 rounded-full transition-colors ${
          checked ? 'bg-[var(--primary,#01696f)]' : 'bg-gray-300 dark:bg-gray-600'
        }`}
      >
        <span className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`} />
      </div>
      {label && <span className="text-sm text-gray-700 dark:text-gray-200">{label}</span>}
    </label>
  )
}

function SaveBar({ status, errorMsg, onSave }: {
  status: SaveStatus; errorMsg?: string; onSave: () => void
}) {
  return (
    <div className="flex items-center justify-between pt-4 border-t border-gray-100 dark:border-gray-800">
      <div className="flex items-center gap-2 text-sm">
        {status === 'saving' && (
          <><Loader2 size={14} className="animate-spin text-[var(--primary,#01696f)]" />
          <span className="text-gray-500">Saving…</span></>
        )}
        {status === 'saved' && (
          <><CheckCircle size={14} className="text-green-500" />
          <span className="text-green-600 dark:text-green-400">Saved successfully</span></>
        )}
        {status === 'error' && (
          <><AlertCircle size={14} className="text-red-500" />
          <span className="text-red-600 dark:text-red-400">{errorMsg ?? 'Failed to save. Try again.'}</span></>
        )}
      </div>
      <button
        onClick={onSave}
        disabled={status === 'saving'}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium
          bg-[var(--primary,#01696f)] text-white hover:opacity-90 active:opacity-80
          disabled:opacity-50 disabled:cursor-not-allowed transition"
      >
        <Save size={14} />
        {status === 'saving' ? 'Saving…' : 'Save Changes'}
      </button>
    </div>
  )
}

// ─── Image Upload Input ───────────────────────────────────────────────────────
function ImageUploadField({
  label, hint, urlValue, onUrlChange, uploadType, preview,
}: {
  label: string
  hint?: string
  urlValue: string
  onUrlChange: (v: string) => void
  uploadType: 'logo' | 'favicon'
  preview?: boolean
}) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFile = async (file: File) => {
    setUploading(true)
    setUploadError(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('type', uploadType)
      const res = await fetch('/api/admin/upload-logo', { method: 'POST', body: fd })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? 'Upload failed')
      onUrlChange(json.url)
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div>
      <FieldLabel hint={hint}>{label}</FieldLabel>
      <div className="flex items-center gap-2">
        <Input value={urlValue} onChange={onUrlChange} placeholder="https://... or upload below" />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm
            border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900
            hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 transition"
        >
          {uploading
            ? <Loader2 size={14} className="animate-spin" />
            : <Upload size={14} />}
          {uploading ? 'Uploading…' : 'Upload'}
        </button>
        <input
          ref={fileRef} type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon"
          className="hidden"
          onChange={e => { if (e.target.files?.[0]) handleFile(e.target.files[0]) }}
        />
      </div>
      {uploadError && (
        <p className="mt-1 text-xs text-red-500">{uploadError}</p>
      )}
      {preview && urlValue && (
        <div className="mt-2 flex items-center gap-2">
          <img src={urlValue} alt="Preview"
            className="h-12 object-contain rounded border border-gray-100 dark:border-gray-700 p-1 bg-white" />
          <span className="text-xs text-gray-400">Live preview</span>
        </div>
      )}
      {!preview && urlValue && (
        <div className="mt-2 w-8 h-8 rounded border border-gray-100 dark:border-gray-700 overflow-hidden bg-white flex items-center justify-center">
          <img src={urlValue} alt="Favicon preview" className="w-full h-full object-contain" />
        </div>
      )}
    </div>
  )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { config, refreshConfig } = useGlobalConfig()
  const [activeTab, setActiveTab]   = useState<SettingsTab>('identity')
  const [form, setForm]             = useState<Partial<TenantConfig>>({})
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [errorMsg, setErrorMsg]     = useState<string | undefined>()
  const [showCustomCss, setShowCustomCss] = useState(false)

  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])

  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (config) setForm(config)
  }, [config])

  const set = useCallback(<K extends keyof TenantConfig>(key: K, value: TenantConfig[K]) => {
    setForm(prev => ({ ...prev, [key]: value }))
  }, [])

  const handleSave = useCallback(async () => {
    if (!form.id) {
      setSaveStatus('error')
      setErrorMsg('Settings not loaded yet. Please wait and try again.')
      return
    }

    setSaveStatus('saving')
    setErrorMsg(undefined)

    const safetyTimer = setTimeout(() => {
      if (mounted.current) {
        setSaveStatus('error')
        setErrorMsg('Request timed out. Check your connection and try again.')
      }
    }, 15000)

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })

      clearTimeout(safetyTimer)
      if (!mounted.current) return

      if (!res.ok) {
        let errText = `HTTP ${res.status}`
        try { const j = await res.json(); errText = j.error ?? errText } catch { /* ignore */ }
        setSaveStatus('error')
        setErrorMsg(errText)
        return
      }

      const saved = await res.json()
      if (mounted.current) setForm(saved)

      // Refresh global config in background so branding updates instantly
      refreshConfig().catch(console.error)

      if (mounted.current) {
        setSaveStatus('saved')
        resetTimer.current = setTimeout(() => {
          if (mounted.current) setSaveStatus('idle')
        }, 3000)
      }
    } catch (err) {
      clearTimeout(safetyTimer)
      if (!mounted.current) return
      const msg = err instanceof Error ? err.message : 'Unknown error'
      setSaveStatus('error')
      setErrorMsg(msg)
    }
  }, [form, refreshConfig])

  useEffect(() => () => {
    if (resetTimer.current) clearTimeout(resetTimer.current)
  }, [])

  if (!config) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="animate-spin text-gray-400" size={32} />
      </div>
    )
  }

  const renderTab = () => {
    switch (activeTab) {

      // ── Tab 1: Identity ──────────────────────────────────────────────────
      case 'identity': return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <FieldLabel hint="Shown across the app, emails, and landing page">Institute Name *</FieldLabel>
              <Input value={form.name ?? ''} onChange={v => set('name', v)} placeholder="e.g. Bansal Classes" />
            </div>
            <div>
              <FieldLabel hint="Short tagline shown below the name on landing page">Tagline</FieldLabel>
              <Input value={form.tagline ?? ''} onChange={v => set('tagline', v)} placeholder="e.g. Excellence in Education Since 1995" />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <FieldLabel hint="Read-only. Contact support to change your slug.">URL Slug</FieldLabel>
              <Input value={form.slug ?? ''} onChange={() => {}} disabled placeholder="e.g. bansal-classes" />
            </div>
            <div className="flex flex-col justify-end">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                Your slug identifies your institute in all internal URLs.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <ImageUploadField
              label="Institute Logo"
              hint="PNG, JPG, SVG or WEBP. Max 2MB. Used in sidebar, landing page, and emails."
              urlValue={form.logo_url ?? ''}
              onUrlChange={v => set('logo_url', v)}
              uploadType="logo"
              preview
            />
            <ImageUploadField
              label="Favicon"
              hint="32x32 ICO or PNG. Used in browser tabs."
              urlValue={form.favicon_url ?? ''}
              onUrlChange={v => set('favicon_url', v)}
              uploadType="favicon"
              preview={false}
            />
          </div>
          <div>
            <FieldLabel hint="Shown as the About Us section on your public landing page. Leave blank to hide.">About Your Institute</FieldLabel>
            <Textarea
              value={form.about_text ?? ''}
              onChange={v => set('about_text', v)}
              placeholder="Tell students and parents about your institute — your history, mission, achievements..."
              rows={5}
            />
          </div>
          <SaveBar status={saveStatus} errorMsg={errorMsg} onSave={handleSave} />
        </div>
      )

      // ── Tab 2: Branding ──────────────────────────────────────────────────
      case 'branding': return (
        <div className="space-y-5">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Changes apply instantly across the entire app after saving — no reload needed.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <FieldLabel hint="Primary accent used for buttons, links, and highlights">Primary Color</FieldLabel>
              <div className="flex items-center gap-3">
                <input type="color" value={form.primary_color ?? '#01696f'}
                  onChange={e => set('primary_color', e.target.value)}
                  className="w-12 h-10 rounded cursor-pointer border border-gray-200 dark:border-gray-700" />
                <Input value={form.primary_color ?? '#01696f'} onChange={v => set('primary_color', v)} placeholder="#01696f" />
              </div>
              <div className="mt-2 h-8 rounded-lg flex items-center justify-center text-xs font-medium text-white"
                style={{ background: form.primary_color ?? '#01696f' }}>Live Preview</div>
            </div>
            <div>
              <FieldLabel hint="Secondary accent used for badges and highlights">Secondary Color</FieldLabel>
              <div className="flex items-center gap-3">
                <input type="color" value={form.secondary_color ?? '#059669'}
                  onChange={e => set('secondary_color', e.target.value)}
                  className="w-12 h-10 rounded cursor-pointer border border-gray-200 dark:border-gray-700" />
                <Input value={form.secondary_color ?? '#059669'} onChange={v => set('secondary_color', v)} placeholder="#059669" />
              </div>
              <div className="mt-2 h-8 rounded-lg flex items-center justify-center text-xs font-medium text-white"
                style={{ background: form.secondary_color ?? '#059669' }}>Live Preview</div>
            </div>
          </div>
          <div>
            <button onClick={() => setShowCustomCss(v => !v)}
              className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition">
              {showCustomCss ? <EyeOff size={14} /> : <Eye size={14} />}
              {showCustomCss ? 'Hide' : 'Show'} Custom CSS (Advanced)
            </button>
            {showCustomCss && (
              <div className="mt-3">
                <div className="mb-2 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-700 dark:text-amber-300">
                  ⚠️ Custom CSS is injected globally. Incorrect CSS can break the layout. Test carefully.
                </div>
                <Textarea value={form.custom_css ?? ''} onChange={v => set('custom_css', v)}
                  placeholder={`/* Your custom CSS */\n.sidebar { ... }`} rows={8} />
              </div>
            )}
          </div>
          <SaveBar status={saveStatus} errorMsg={errorMsg} onSave={handleSave} />
        </div>
      )

      // ── Tab 3: Student Portal ────────────────────────────────────────────
      case 'student-portal': return (
        <div className="space-y-5">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Control what students see on their login screen, dashboard, and your public landing page.
          </p>

          {/* Login Screen */}
          <div className="p-4 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/40 space-y-4">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Student Login Screen</h3>
            <div>
              <FieldLabel hint="Shown below the login form on the student login page">Welcome Message</FieldLabel>
              <Textarea value={form.student_login_message ?? ''} onChange={v => set('student_login_message', v)}
                placeholder="e.g. Welcome back! Your success is our mission." rows={2} />
            </div>
          </div>

          {/* Dashboard Notice */}
          <div className="p-4 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/40 space-y-4">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Dashboard Notice Banner</h3>
            <div>
              <FieldLabel hint="Persistent notice banner shown at the top of the student dashboard. Leave blank to hide.">Notice Text</FieldLabel>
              <Textarea value={form.student_portal_notice ?? ''} onChange={v => set('student_portal_notice', v)}
                placeholder="e.g. JEE Mains registration deadline: 15th June." rows={2} />
            </div>
          </div>

          {/* Marquee */}
          <div className="p-4 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/40 space-y-4">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Scrolling Ticker (Marquee)</h3>
            <Toggle checked={form.marquee_enabled ?? false} onChange={v => set('marquee_enabled', v)}
              label="Enable scrolling marquee ticker on student screens" />
            {form.marquee_enabled && (
              <div>
                <FieldLabel hint="This text scrolls across the top of student portal screens">Marquee Text</FieldLabel>
                <Input value={form.marquee_text ?? ''} onChange={v => set('marquee_text', v)}
                  placeholder="e.g. Congratulations to our JEE Advanced 2025 toppers! ★ Admissions open for 2025-26 batch" />
              </div>
            )}
          </div>

          {/* Admissions */}
          <div className="p-4 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/40 space-y-4">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Admissions</h3>
            <Toggle checked={form.admission_open ?? false} onChange={v => set('admission_open', v)}
              label="Admissions are currently open — show admission badge on landing page" />
            {form.admission_open && (
              <div>
                <FieldLabel hint="External link to your admission or inquiry form">Admission Form URL</FieldLabel>
                <Input value={form.admission_form_url ?? ''} onChange={v => set('admission_form_url', v)}
                  placeholder="https://forms.google.com/..." />
              </div>
            )}
          </div>

          {/* Results */}
          <div>
            <FieldLabel hint="Controls who can see exam results and marks">Results Visibility</FieldLabel>
            <select value={form.results_visibility ?? 'students-only'}
              onChange={e => set('results_visibility', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700
                bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100
                text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 transition">
              <option value="students-only">Students Only (must be logged in)</option>
              <option value="public">Public (anyone with the link)</option>
              <option value="disabled">Disabled (hide results from everyone)</option>
            </select>
          </div>

          {/* Landing Page */}
          <div className="p-4 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/40 space-y-4">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Public Landing Page</h3>
            <Toggle checked={form.landing_page_enabled ?? true} onChange={v => set('landing_page_enabled', v)}
              label="Show public landing page (disable to redirect directly to student login)" />
            {form.landing_page_enabled && (
              <div className="space-y-4">
                <div>
                  <FieldLabel hint="Big headline text on your public landing page">Hero Title</FieldLabel>
                  <Input value={form.landing_hero_title ?? ''} onChange={v => set('landing_hero_title', v)}
                    placeholder="e.g. Achieve Your IIT Dream With Us" />
                </div>
                <div>
                  <FieldLabel hint="Sub-text below the hero title">Hero Subtitle</FieldLabel>
                  <Textarea value={form.landing_hero_subtitle ?? ''} onChange={v => set('landing_hero_subtitle', v)}
                    placeholder="e.g. Trusted by 10,000+ students for JEE & NEET preparation" rows={2} />
                </div>
                <div>
                  <FieldLabel hint="Text on the main CTA button on the landing page">CTA Button Text</FieldLabel>
                  <Input value={form.landing_hero_cta_text ?? ''} onChange={v => set('landing_hero_cta_text', v)}
                    placeholder="e.g. Student Login" />
                </div>
              </div>
            )}
          </div>

          <SaveBar status={saveStatus} errorMsg={errorMsg} onSave={handleSave} />
        </div>
      )

      // ── Tab 4: Contact & Social ──────────────────────────────────────────
      case 'contact': return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <FieldLabel>Phone Number</FieldLabel>
              <Input value={form.phone ?? ''} onChange={v => set('phone', v)} placeholder="+91 98765 43210" />
            </div>
            <div>
              <FieldLabel>Email Address</FieldLabel>
              <Input value={form.email ?? ''} onChange={v => set('email', v)} placeholder="info@institute.com" type="email" />
            </div>
          </div>
          <div>
            <FieldLabel>Institute Address</FieldLabel>
            <Textarea value={form.address ?? ''} onChange={v => set('address', v)} placeholder="Full address" rows={2} />
          </div>
          <div>
            <FieldLabel hint="Your institute's main website (if any)">Website URL</FieldLabel>
            <Input value={form.website ?? ''} onChange={v => set('website', v)} placeholder="https://bansalclasses.com" />
          </div>
          <div>
            <FieldLabel hint="Shown in the footer of all app pages">Footer Text</FieldLabel>
            <Input value={form.footer_text ?? ''} onChange={v => set('footer_text', v)}
              placeholder="\u00a9 2025 Bansal Classes. All rights reserved." />
          </div>
          <hr className="border-gray-100 dark:border-gray-800" />
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Social Media</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <FieldLabel>Instagram URL</FieldLabel>
              <Input value={form.instagram_url ?? ''} onChange={v => set('instagram_url', v)} placeholder="https://instagram.com/..." />
            </div>
            <div>
              <FieldLabel>YouTube Channel URL</FieldLabel>
              <Input value={form.youtube_url ?? ''} onChange={v => set('youtube_url', v)} placeholder="https://youtube.com/@..." />
            </div>
            <div>
              <FieldLabel>Facebook Page URL</FieldLabel>
              <Input value={form.facebook_url ?? ''} onChange={v => set('facebook_url', v)} placeholder="https://facebook.com/..." />
            </div>
            <div>
              <FieldLabel hint="For WhatsApp chat widget on student portal. Include country code, no +">WhatsApp Number</FieldLabel>
              <Input value={form.whatsapp_number ?? ''} onChange={v => set('whatsapp_number', v)}
                placeholder="919876543210" />
            </div>
          </div>
          <SaveBar status={saveStatus} errorMsg={errorMsg} onSave={handleSave} />
        </div>
      )

      // ── Tab 5: Academic ──────────────────────────────────────────────────
      case 'academic': return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <FieldLabel hint="Pre-fills labels on exams, fees, and reports">Current Academic Year</FieldLabel>
              <Input value={form.academic_year ?? ''} onChange={v => set('academic_year', v)} placeholder="e.g. 2025-26" />
            </div>
            <div>
              <FieldLabel hint="Affects date and time display across the app">Timezone</FieldLabel>
              <select value={form.timezone ?? 'Asia/Kolkata'} onChange={e => set('timezone', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700
                  bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100
                  text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 transition">
                {TIMEZONES.map(tz => <option key={tz.value} value={tz.value}>{tz.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <FieldLabel hint="Used to highlight working days on the attendance calendar">Working Days</FieldLabel>
            <div className="flex flex-wrap gap-2 mt-1">
              {WEEKDAYS.map(day => {
                const active = (form.working_days ?? []).includes(day)
                return (
                  <button key={day} type="button"
                    onClick={() => {
                      const curr = form.working_days ?? []
                      set('working_days', active ? curr.filter(d => d !== day) : [...curr, day])
                    }}
                    className={`px-4 py-1.5 rounded-full text-sm font-medium border transition ${
                      active
                        ? 'bg-[var(--primary,#01696f)] text-white border-transparent'
                        : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:border-gray-400'
                    }`}>
                    {day}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <FieldLabel>Fee Currency</FieldLabel>
              <select value={form.fee_currency ?? 'INR'}
                onChange={e => {
                  const cur = CURRENCIES.find(c => c.code === e.target.value)
                  set('fee_currency', e.target.value)
                  if (cur) set('fee_currency_symbol', cur.symbol)
                }}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700
                  bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100
                  text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 transition">
                {CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel hint="Auto-filled from currency selection above">Currency Symbol</FieldLabel>
              <Input value={form.fee_currency_symbol ?? '\u20b9'} onChange={v => set('fee_currency_symbol', v)} placeholder="\u20b9" />
            </div>
          </div>
          <Toggle checked={form.allow_student_self_register ?? false}
            onChange={v => set('allow_student_self_register', v)}
            label="Allow students to self-register (open signup on student login page)" />
          <SaveBar status={saveStatus} errorMsg={errorMsg} onSave={handleSave} />
        </div>
      )

      // ── Tab 6: Feature Flags ─────────────────────────────────────────────
      case 'features': return (
        <div className="space-y-4">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Toggle entire sections on or off for all users. Disabled features are hidden from both admin and student navigation immediately after saving.
          </p>
          {([
            { key: 'feature_timetable'     as const, label: 'Timetable',       desc: 'Class schedules and period timetables' },
            { key: 'feature_exams'         as const, label: 'Exams & Results', desc: 'Exam management, mark entry, and result cards' },
            { key: 'feature_resources'     as const, label: 'Resources',       desc: 'Study materials, notes, and PDF uploads' },
            { key: 'feature_announcements' as const, label: 'Announcements',   desc: 'Notices and broadcasts to students' },
            { key: 'feature_attendance'    as const, label: 'Attendance',      desc: 'Daily attendance tracking and reports' },
            { key: 'feature_fees'          as const, label: 'Fee Management',  desc: 'Fee collection, receipts, and ledger' },
          ]).map(({ key, label, desc }) => (
            <div key={key}
              className="flex items-center justify-between p-4 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/40">
              <div>
                <p className="text-sm font-medium text-gray-800 dark:text-gray-100">{label}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{desc}</p>
              </div>
              <Toggle checked={form[key] ?? true} onChange={v => set(key, v)} />
            </div>
          ))}
          <SaveBar status={saveStatus} errorMsg={errorMsg} onSave={handleSave} />
        </div>
      )

      // ── Tab 7: System ────────────────────────────────────────────────────
      case 'system': return (
        <div className="space-y-5">
          {/* Maintenance Mode */}
          <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 space-y-4">
            <h3 className="text-sm font-semibold text-amber-800 dark:text-amber-200">Maintenance Mode</h3>
            <p className="text-xs text-amber-700 dark:text-amber-300">
              When enabled, students and other non-admin users will see a maintenance page. Admins can still log in and use the portal normally.
            </p>
            <Toggle checked={form.maintenance_mode ?? false} onChange={v => set('maintenance_mode', v)}
              label="Enable maintenance mode" />
            {form.maintenance_mode && (
              <div>
                <FieldLabel hint="Message shown to students during maintenance">Maintenance Message</FieldLabel>
                <Textarea value={form.maintenance_message ?? ''} onChange={v => set('maintenance_message', v)}
                  placeholder="We are currently down for scheduled maintenance. We'll be back in a few hours!" rows={2} />
              </div>
            )}
          </div>

          {/* Data Export */}
          <div className="p-4 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/40 space-y-3">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Data Export</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">Download records as CSV for backup or migration.</p>
            <div className="flex flex-wrap gap-3">
              <a href="/api/admin/export?type=students"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium
                  border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900
                  hover:bg-gray-50 dark:hover:bg-gray-800 transition">
                <Download size={14} /> Export Students CSV
              </a>
              <a href="/api/admin/export?type=fees"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium
                  border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900
                  hover:bg-gray-50 dark:hover:bg-gray-800 transition">
                <Download size={14} /> Export Fee Records CSV
              </a>
            </div>
          </div>

          {/* Danger Zone */}
          <div className="p-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-900/10 space-y-3">
            <h3 className="text-sm font-semibold text-red-700 dark:text-red-400">Danger Zone</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">These actions are irreversible. Proceed with extreme caution.</p>
            <button
              onClick={() => {
                if (window.confirm('Reset all settings to defaults? This cannot be undone.')) {
                  alert('Reset will be wired to /api/admin/settings/reset in a future update.')
                }
              }}
              className="px-4 py-2 rounded-lg text-sm font-medium text-red-600 dark:text-red-400
                border border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/30 transition">
              Reset All Settings to Defaults
            </button>
          </div>

          <SaveBar status={saveStatus} errorMsg={errorMsg} onSave={handleSave} />
        </div>
      )

      default: return null
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Manage your institute&apos;s identity, branding, portal content, and system configuration.
        </p>
      </div>

      {/* Tab navigation */}
      <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-gray-100 dark:bg-gray-800/60">
        {TABS.map(tab => (
          <button key={tab.id}
            onClick={() => { setActiveTab(tab.id); setSaveStatus('idle'); setErrorMsg(undefined) }}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === tab.id
                ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
            }`}>
            {tab.icon}
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-6 shadow-sm">
        {renderTab()}
      </div>
    </div>
  )
}
