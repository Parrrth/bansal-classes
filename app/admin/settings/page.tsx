'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import type { TenantConfig } from '@/context/GlobalConfigContext'
import type { SaveStatus, SettingsTab } from '@/types/settings'
import {
  Building2, Palette, Users, Phone, GraduationCap,
  ToggleLeft, Shield, Save, CheckCircle, AlertCircle,
  Eye, EyeOff, Loader2, Download, Upload, X,
  Instagram, Youtube, Facebook, MessageCircle,
  Globe, MapPin, Mail, Smartphone, ChevronRight,
  BookOpen, ClipboardList, Bell, Calendar, CreditCard, Clock,
  Sparkles, LayoutTemplate, Monitor,
} from 'lucide-react'

// ─── Tab config ────────────────────────────────────────────────────────────────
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

// ─── Utility: hex to readable contrast colour ──────────────────────────────────
function contrastColor(hex: string): string {
  const c = hex.replace('#', '')
  if (c.length < 6) return '#fff'
  const r = parseInt(c.slice(0,2),16)
  const g = parseInt(c.slice(2,4),16)
  const b = parseInt(c.slice(4,6),16)
  return (r*299 + g*587 + b*114) / 1000 > 128 ? '#1a1a1a' : '#ffffff'
}

// ─── Sub-components ────────────────────────────────────────────────────────────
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
        text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary,#01696f)]/40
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
        text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary,#01696f)]/40
        placeholder:text-gray-400 dark:placeholder:text-gray-500 resize-none transition"
    />
  )
}

function Toggle({ checked, onChange, label, description }: {
  checked: boolean; onChange: (v: boolean) => void; label?: string; description?: string
}) {
  return (
    <label className="flex items-start gap-3 cursor-pointer select-none group">
      <div
        role="switch" aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 w-10 h-6 rounded-full transition-all duration-200 flex-shrink-0 ${
          checked ? 'bg-[var(--primary,#01696f)]' : 'bg-gray-300 dark:bg-gray-600'
        }`}
      >
        <span className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`} />
      </div>
      {(label || description) && (
        <div>
          {label && <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{label}</span>}
          {description && <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{description}</p>}
        </div>
      )}
    </label>
  )
}

function SaveBar({ status, errorMsg, onSave, isDirty }: {
  status: SaveStatus; errorMsg?: string; onSave: () => void; isDirty?: boolean
}) {
  return (
    <div className={`flex items-center justify-between pt-4 border-t border-gray-100 dark:border-gray-800 transition-all`}>
      <div className="flex items-center gap-2 text-sm">
        {isDirty && status === 'idle' && (
          <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 text-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            Unsaved changes
          </span>
        )}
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
        className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium
          bg-[var(--primary,#01696f)] text-white hover:opacity-90 active:scale-95
          disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150"
      >
        {status === 'saving' ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
        {status === 'saving' ? 'Saving…' : 'Save Changes'}
      </button>
    </div>
  )
}

// ─── Image Upload ───────────────────────────────────────────────────────────────
function ImageUploadField({
  label, hint, urlValue, onUrlChange, uploadType, preview,
}: {
  label: string; hint?: string; urlValue: string
  onUrlChange: (v: string) => void
  uploadType: 'logo' | 'favicon'; preview?: boolean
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
        <Input value={urlValue} onChange={v => { setUploadError(null); onUrlChange(v) }} placeholder="https://… or upload" />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm
            border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900
            hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 transition"
        >
          {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
          {uploading ? 'Uploading…' : 'Upload'}
        </button>
        <input ref={fileRef} type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon"
          className="hidden"
          onChange={e => { if (e.target.files?.[0]) handleFile(e.target.files[0]) }}
        />
      </div>
      {uploadError && <p className="mt-1 text-xs text-red-500">{uploadError}</p>}
      {preview && urlValue && (
        <div className="mt-2 flex items-center gap-2">
          <div className="relative">
            <img src={urlValue} alt="Logo preview" onError={e => { (e.target as HTMLImageElement).style.display='none' }}
              className="h-14 max-w-[180px] object-contain rounded-lg border border-gray-100 dark:border-gray-700 p-2 bg-white shadow-sm" />
          </div>
          <span className="text-xs text-gray-400">Live preview</span>
        </div>
      )}
      {!preview && urlValue && (
        <div className="mt-2 flex items-center gap-2">
          <div className="w-8 h-8 rounded border border-gray-100 dark:border-gray-700 overflow-hidden bg-white flex items-center justify-center">
            <img src={urlValue} alt="Favicon" onError={e => { (e.target as HTMLImageElement).style.display='none' }}
              className="w-full h-full object-contain" />
          </div>
          <span className="text-xs text-gray-400">32×32 preview</span>
        </div>
      )}
    </div>
  )
}

// ─── Live Branding Preview Panel ───────────────────────────────────────────────
function BrandingPreview({ primary, secondary, name, logo }: {
  primary: string; secondary: string; name: string; logo?: string | null
}) {
  const btnText = contrastColor(primary)
  const secText = contrastColor(secondary)
  return (
    <div className="rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden shadow-md">
      <div className="px-3 py-2 bg-gray-100 dark:bg-gray-800 flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
        <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
        <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
        <span className="ml-2 text-xs text-gray-500 dark:text-gray-400 font-mono">Live Preview</span>
      </div>
      {/* Sidebar mock */}
      <div className="flex h-52 bg-white dark:bg-gray-950">
        <div className="w-44 border-r border-gray-100 dark:border-gray-800 flex flex-col p-3 gap-2" style={{ background: primary }}>
          <div className="flex items-center gap-2 mb-2 pb-2 border-b border-white/20">
            {logo
              ? <img src={logo} alt="" className="w-7 h-7 rounded object-contain bg-white/20 p-0.5" onError={e => { (e.target as HTMLImageElement).style.display='none' }} />
              : <div className="w-7 h-7 rounded flex items-center justify-center text-xs font-bold" style={{ background: 'rgba(255,255,255,0.25)', color: btnText }}>{name.charAt(0)}</div>
            }
            <span className="text-xs font-semibold truncate" style={{ color: btnText }}>{name || 'Institute'}</span>
          </div>
          {['Dashboard', 'Students', 'Attendance', 'Exams', 'Fees'].map(item => (
            <div key={item} className="px-2 py-1 rounded text-xs" style={{ color: btnText, opacity: 0.85 }}>{item}</div>
          ))}
        </div>
        {/* Main area */}
        <div className="flex-1 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="h-4 w-32 rounded" style={{ background: primary, opacity: 0.15 }} />
            <div className="px-3 py-1 rounded-full text-xs font-medium" style={{ background: secondary, color: secText }}>Badge</div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[0,1].map(i => (
              <div key={i} className="rounded-lg border border-gray-100 dark:border-gray-800 p-2.5 space-y-1.5">
                <div className="h-2.5 w-16 rounded bg-gray-200 dark:bg-gray-700" />
                <div className="h-5 w-10 rounded font-bold text-sm flex items-center" style={{ color: primary }}>42</div>
              </div>
            ))}
          </div>
          <button className="px-4 py-1.5 rounded-lg text-xs font-medium w-full" style={{ background: primary, color: btnText }}>
            Primary Button
          </button>
          <div className="h-1.5 w-full rounded-full" style={{ background: primary, opacity: 0.2 }}>
            <div className="h-full w-2/3 rounded-full" style={{ background: primary }} />
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Student Login Preview ──────────────────────────────────────────────────────
function StudentLoginPreview({ form }: { form: Partial<TenantConfig> }) {
  const primary = form.primary_color ?? '#01696f'
  const btnText = contrastColor(primary)
  return (
    <div className="rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden shadow-md">
      <div className="px-3 py-2 bg-gray-100 dark:bg-gray-800 flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
        <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
        <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
        <span className="ml-2 text-xs text-gray-500 dark:text-gray-400 font-mono">Student Login Preview</span>
      </div>
      <div className="bg-gray-50 dark:bg-gray-900 p-5 space-y-3">
        {form.marquee_enabled && form.marquee_text && (
          <div className="overflow-hidden rounded px-2 py-1 text-xs font-medium text-white" style={{ background: primary }}>
            <span className="animate-pulse">{form.marquee_text}</span>
          </div>
        )}
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm space-y-3 max-w-xs mx-auto">
          <div className="text-center space-y-1">
            {form.logo_url
              ? <img src={form.logo_url} alt="" className="h-10 object-contain mx-auto" onError={e => { (e.target as HTMLImageElement).style.display='none' }} />
              : <div className="w-10 h-10 rounded-xl mx-auto flex items-center justify-center text-lg font-bold text-white" style={{ background: primary }}>{(form.name ?? 'I').charAt(0)}</div>
            }
            <p className="text-sm font-bold text-gray-900 dark:text-white">{form.name || 'Institute Name'}</p>
            {form.tagline && <p className="text-xs text-gray-500">{form.tagline}</p>}
          </div>
          {form.student_login_message && (
            <div className="text-xs text-center text-gray-500 dark:text-gray-400 px-2 py-1.5 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
              {form.student_login_message}
            </div>
          )}
          <div className="space-y-2">
            <div className="h-8 rounded-lg bg-gray-100 dark:bg-gray-700 text-xs flex items-center px-3 text-gray-400">student@email.com</div>
            <div className="h-8 rounded-lg bg-gray-100 dark:bg-gray-700 text-xs flex items-center px-3 text-gray-400">••••••••</div>
          </div>
          <button className="w-full py-2 rounded-lg text-xs font-semibold" style={{ background: primary, color: btnText }}>Log In</button>
        </div>
        {form.admission_open && (
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> Admissions Open
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Feature Flag Card ──────────────────────────────────────────────────────────
function FeatureFlagCard({ icon, label, desc, featureKey, value, onChange }: {
  icon: React.ReactNode; label: string; desc: string
  featureKey: string; value: boolean; onChange: (v: boolean) => void
}) {
  return (
    <div className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-200 ${
      value
        ? 'border-[var(--primary,#01696f)]/20 bg-[var(--primary,#01696f)]/5 dark:bg-[var(--primary,#01696f)]/10'
        : 'border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/40'
    }`}>
      <div className="flex items-center gap-3">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
          value ? 'bg-[var(--primary,#01696f)] text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-500'
        }`}>{icon}</div>
        <div>
          <p className="text-sm font-medium text-gray-800 dark:text-gray-100">{label}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{desc}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
          value ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-500'
        }`}>{value ? 'ON' : 'OFF'}</span>
        <Toggle checked={value} onChange={onChange} />
      </div>
    </div>
  )
}

// ─── Section Card ───────────────────────────────────────────────────────────────
function SectionCard({ title, children, accent }: {
  title: string; children: React.ReactNode; accent?: 'amber' | 'red' | 'blue' | 'default'
}) {
  const styles = {
    amber: 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20',
    red:   'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-900/10',
    blue:  'border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-900/10',
    default: 'border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/40',
  }
  const headings = {
    amber: 'text-amber-800 dark:text-amber-200',
    red:   'text-red-700 dark:text-red-400',
    blue:  'text-blue-700 dark:text-blue-300',
    default: 'text-gray-700 dark:text-gray-200',
  }
  const key = accent ?? 'default'
  return (
    <div className={`p-4 rounded-xl border space-y-4 ${styles[key]}`}>
      <h3 className={`text-sm font-semibold ${headings[key]}`}>{title}</h3>
      {children}
    </div>
  )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { config, refreshConfig } = useGlobalConfig()
  const [activeTab, setActiveTab]       = useState<SettingsTab>('identity')
  const [form, setForm]                 = useState<Partial<TenantConfig>>({})
  const [originalForm, setOriginalForm] = useState<Partial<TenantConfig>>({})
  const [saveStatus, setSaveStatus]     = useState<SaveStatus>('idle')
  const [errorMsg, setErrorMsg]         = useState<string | undefined>()
  const [showCustomCss, setShowCustomCss] = useState(false)
  const [showPreview, setShowPreview]   = useState(true)

  const mounted    = useRef(true)
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])

  useEffect(() => {
    if (config) {
      setForm(config)
      setOriginalForm(config)
    }
  }, [config])

  const isDirty = JSON.stringify(form) !== JSON.stringify(originalForm)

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
      if (mounted.current) { setSaveStatus('error'); setErrorMsg('Request timed out. Check your connection and try again.') }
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
        setSaveStatus('error'); setErrorMsg(errText); return
      }

      const saved = await res.json()
      if (mounted.current) { setForm(saved); setOriginalForm(saved) }
      refreshConfig().catch(console.error)

      if (mounted.current) {
        setSaveStatus('saved')
        resetTimer.current = setTimeout(() => { if (mounted.current) setSaveStatus('idle') }, 3000)
      }
    } catch (err) {
      clearTimeout(safetyTimer)
      if (!mounted.current) return
      setSaveStatus('error')
      setErrorMsg(err instanceof Error ? err.message : 'Unknown error')
    }
  }, [form, refreshConfig])

  useEffect(() => () => { if (resetTimer.current) clearTimeout(resetTimer.current) }, [])

  // Warn before leaving with unsaved changes
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isDirty) { e.preventDefault(); e.returnValue = '' }
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [isDirty])

  if (!config) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <Loader2 className="animate-spin text-[var(--primary,#01696f)]" size={32} />
        <p className="text-sm text-gray-500">Loading settings…</p>
      </div>
    )
  }

  // ─── Tab renderers ──────────────────────────────────────────────────────────
  const renderTab = () => {
    switch (activeTab) {

      // ── Tab 1: Identity ──────────────────────────────────────────────────────
      case 'identity': return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <FieldLabel hint="Shown across the app, emails, and landing page">Institute Name *</FieldLabel>
              <Input value={form.name ?? ''} onChange={v => set('name', v)} placeholder="e.g. Bansal Classes" />
            </div>
            <div>
              <FieldLabel hint="Short tagline shown on landing page and login screen">Tagline</FieldLabel>
              <Input value={form.tagline ?? ''} onChange={v => set('tagline', v)}
                placeholder="e.g. Excellence in Education Since 1995" />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <FieldLabel hint="Read-only. Contact support to change your URL slug.">URL Slug</FieldLabel>
              <Input value={form.slug ?? ''} onChange={() => {}} disabled placeholder="e.g. bansal-classes" />
            </div>
            <div className="flex flex-col justify-end pb-0.5">
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Your slug identifies your institute in all internal URLs and reports.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <ImageUploadField
              label="Institute Logo"
              hint="PNG, JPG, SVG or WEBP. Max 2MB."
              urlValue={form.logo_url ?? ''}
              onUrlChange={v => set('logo_url', v)}
              uploadType="logo" preview
            />
            <ImageUploadField
              label="Favicon"
              hint="32×32 ICO or PNG. Shows in browser tabs."
              urlValue={form.favicon_url ?? ''}
              onUrlChange={v => set('favicon_url', v)}
              uploadType="favicon" preview={false}
            />
          </div>
          <div>
            <FieldLabel hint="Shown as the About section on your public landing page. Leave blank to hide.">About Your Institute</FieldLabel>
            <Textarea
              value={form.about_text ?? ''}
              onChange={v => set('about_text', v)}
              placeholder="Tell students and parents about your institute — your history, mission, achievements…"
              rows={5}
            />
          </div>
          <SaveBar status={saveStatus} errorMsg={errorMsg} onSave={handleSave} isDirty={isDirty} />
        </div>
      )

      // ── Tab 2: Branding ──────────────────────────────────────────────────────
      case 'branding': return (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Changes apply instantly across the entire app after saving.
            </p>
            <button onClick={() => setShowPreview(v => !v)}
              className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition">
              <Monitor size={13} /> {showPreview ? 'Hide' : 'Show'} Preview
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Controls */}
            <div className="space-y-5">
              <div>
                <FieldLabel hint="Primary accent: buttons, sidebar, links, highlights">Primary Color</FieldLabel>
                <div className="flex items-center gap-3">
                  <input type="color" value={form.primary_color ?? '#01696f'}
                    onChange={e => set('primary_color', e.target.value)}
                    className="w-12 h-10 rounded-lg cursor-pointer border border-gray-200 dark:border-gray-700 p-0.5" />
                  <Input value={form.primary_color ?? '#01696f'} onChange={v => set('primary_color', v)} placeholder="#01696f" />
                </div>
                <div className="mt-2 h-8 rounded-lg flex items-center justify-center text-xs font-semibold transition-all"
                  style={{ background: form.primary_color ?? '#01696f', color: contrastColor(form.primary_color ?? '#01696f') }}>
                  Primary — Buttons &amp; Sidebar
                </div>
              </div>
              <div>
                <FieldLabel hint="Secondary accent: badges, tags, and highlights">Secondary Color</FieldLabel>
                <div className="flex items-center gap-3">
                  <input type="color" value={form.secondary_color ?? '#059669'}
                    onChange={e => set('secondary_color', e.target.value)}
                    className="w-12 h-10 rounded-lg cursor-pointer border border-gray-200 dark:border-gray-700 p-0.5" />
                  <Input value={form.secondary_color ?? '#059669'} onChange={v => set('secondary_color', v)} placeholder="#059669" />
                </div>
                <div className="mt-2 h-8 rounded-lg flex items-center justify-center text-xs font-semibold transition-all"
                  style={{ background: form.secondary_color ?? '#059669', color: contrastColor(form.secondary_color ?? '#059669') }}>
                  Secondary — Badges &amp; Tags
                </div>
              </div>
              {/* Preset swatches */}
              <div>
                <FieldLabel>Quick Presets</FieldLabel>
                <div className="flex flex-wrap gap-2 mt-1">
                  {[
                    { name: 'Teal',    p: '#01696f', s: '#059669' },
                    { name: 'Indigo',  p: '#4f46e5', s: '#6366f1' },
                    { name: 'Rose',    p: '#e11d48', s: '#f43f5e' },
                    { name: 'Amber',   p: '#d97706', s: '#f59e0b' },
                    { name: 'Slate',   p: '#475569', s: '#64748b' },
                    { name: 'Purple',  p: '#7c3aed', s: '#8b5cf6' },
                    { name: 'Orange',  p: '#ea580c', s: '#f97316' },
                    { name: 'Blue',    p: '#1d4ed8', s: '#3b82f6' },
                  ].map(preset => (
                    <button key={preset.name} title={preset.name}
                      onClick={() => { set('primary_color', preset.p); set('secondary_color', preset.s) }}
                      className="w-7 h-7 rounded-full border-2 border-white dark:border-gray-800 shadow-sm hover:scale-110 transition-transform ring-2 ring-transparent hover:ring-gray-300"
                      style={{ background: preset.p }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <button onClick={() => setShowCustomCss(v => !v)}
                  className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition">
                  {showCustomCss ? <EyeOff size={14} /> : <Eye size={14} />}
                  {showCustomCss ? 'Hide' : 'Show'} Custom CSS (Advanced)
                </button>
                {showCustomCss && (
                  <div className="mt-3 space-y-2">
                    <div className="px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-700 dark:text-amber-300">
                      ⚠️ Custom CSS is injected globally. Incorrect CSS can break the layout. Test carefully.
                    </div>
                    <Textarea value={form.custom_css ?? ''} onChange={v => set('custom_css', v)}
                      placeholder={`/* Your custom CSS */\n.sidebar { ... }`} rows={8} />
                  </div>
                )}
              </div>
            </div>
            {/* Live Preview */}
            {showPreview && (
              <div className="space-y-3">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">App Preview</p>
                <BrandingPreview
                  primary={form.primary_color ?? '#01696f'}
                  secondary={form.secondary_color ?? '#059669'}
                  name={form.name ?? 'Institute'}
                  logo={form.logo_url}
                />
              </div>
            )}
          </div>
          <SaveBar status={saveStatus} errorMsg={errorMsg} onSave={handleSave} isDirty={isDirty} />
        </div>
      )

      // ── Tab 3: Student Portal ─────────────────────────────────────────────────
      case 'student-portal': return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Controls */}
            <div className="space-y-4">
              <SectionCard title="Student Login Screen">
                <div>
                  <FieldLabel hint="Shown below the login form on the student login page">Welcome Message</FieldLabel>
                  <Textarea value={form.student_login_message ?? ''} onChange={v => set('student_login_message', v)}
                    placeholder="e.g. Welcome back! Your success is our mission." rows={2} />
                </div>
              </SectionCard>

              <SectionCard title="Dashboard Notice Banner">
                <div>
                  <FieldLabel hint="Persistent notice at the top of the student dashboard. Leave blank to hide.">Notice Text</FieldLabel>
                  <Textarea value={form.student_portal_notice ?? ''} onChange={v => set('student_portal_notice', v)}
                    placeholder="e.g. JEE Mains registration deadline: 15th June." rows={2} />
                </div>
              </SectionCard>

              <SectionCard title="Scrolling Ticker (Marquee)">
                <Toggle checked={form.marquee_enabled ?? false} onChange={v => set('marquee_enabled', v)}
                  label="Enable scrolling ticker" description="Scrolls across the top of student portal screens" />
                {form.marquee_enabled && (
                  <div>
                    <FieldLabel>Marquee Text</FieldLabel>
                    <Input value={form.marquee_text ?? ''} onChange={v => set('marquee_text', v)}
                      placeholder="e.g. Congratulations to our JEE Advanced 2025 toppers! ★" />
                  </div>
                )}
              </SectionCard>

              <SectionCard title="Admissions">
                <Toggle checked={form.admission_open ?? false} onChange={v => set('admission_open', v)}
                  label="Admissions are open" description="Show green admission badge on landing page and login screen" />
                {form.admission_open && (
                  <div>
                    <FieldLabel hint="External link to your admission or inquiry form">Admission Form URL</FieldLabel>
                    <Input value={form.admission_form_url ?? ''} onChange={v => set('admission_form_url', v)}
                      placeholder="https://forms.google.com/…" />
                  </div>
                )}
              </SectionCard>

              <div>
                <FieldLabel hint="Controls who can see exam results and marks">Results Visibility</FieldLabel>
                <select value={form.results_visibility ?? 'students-only'}
                  onChange={e => set('results_visibility', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700
                    bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100
                    text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary,#01696f)]/40 transition">
                  <option value="students-only">Students Only (must be logged in)</option>
                  <option value="public">Public (anyone with the link)</option>
                  <option value="disabled">Disabled (hide results from everyone)</option>
                </select>
              </div>

              <SectionCard title="Public Landing Page">
                <Toggle checked={form.landing_page_enabled ?? true} onChange={v => set('landing_page_enabled', v)}
                  label="Show public landing page"
                  description="Disable to redirect directly to student login instead" />
                {form.landing_page_enabled && (
                  <div className="space-y-3">
                    <div>
                      <FieldLabel hint="Big headline on your public landing page">Hero Title</FieldLabel>
                      <Input value={form.landing_hero_title ?? ''} onChange={v => set('landing_hero_title', v)}
                        placeholder="e.g. Achieve Your IIT Dream With Us" />
                    </div>
                    <div>
                      <FieldLabel hint="Sub-text below the hero title">Hero Subtitle</FieldLabel>
                      <Textarea value={form.landing_hero_subtitle ?? ''} onChange={v => set('landing_hero_subtitle', v)}
                        placeholder="e.g. Trusted by 10,000+ students for JEE &amp; NEET preparation" rows={2} />
                    </div>
                    <div>
                      <FieldLabel hint="CTA button text on the landing page">CTA Button Text</FieldLabel>
                      <Input value={form.landing_hero_cta_text ?? ''} onChange={v => set('landing_hero_cta_text', v)}
                        placeholder="e.g. Student Login" />
                    </div>
                  </div>
                )}
              </SectionCard>
            </div>

            {/* Live Preview */}
            <div className="space-y-3">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Student Login Preview</p>
              <StudentLoginPreview form={form} />
            </div>
          </div>
          <SaveBar status={saveStatus} errorMsg={errorMsg} onSave={handleSave} isDirty={isDirty} />
        </div>
      )

      // ── Tab 4: Contact & Social ───────────────────────────────────────────────
      case 'contact': return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <FieldLabel>Phone Number</FieldLabel>
              <div className="flex items-center gap-2">
                <Smartphone size={16} className="text-gray-400 flex-shrink-0" />
                <Input value={form.phone ?? ''} onChange={v => set('phone', v)} placeholder="+91 98765 43210" />
              </div>
            </div>
            <div>
              <FieldLabel>Email Address</FieldLabel>
              <div className="flex items-center gap-2">
                <Mail size={16} className="text-gray-400 flex-shrink-0" />
                <Input value={form.email ?? ''} onChange={v => set('email', v)} placeholder="info@institute.com" type="email" />
              </div>
            </div>
          </div>
          <div>
            <FieldLabel>Institute Address</FieldLabel>
            <div className="flex items-start gap-2">
              <MapPin size={16} className="text-gray-400 flex-shrink-0 mt-2.5" />
              <Textarea value={form.address ?? ''} onChange={v => set('address', v)} placeholder="Full address" rows={2} />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <FieldLabel hint="Your institute's main website (if any)">Website URL</FieldLabel>
              <div className="flex items-center gap-2">
                <Globe size={16} className="text-gray-400 flex-shrink-0" />
                <Input value={form.website ?? ''} onChange={v => set('website', v)} placeholder="https://bansalclasses.com" />
              </div>
            </div>
            <div>
              <FieldLabel hint="Shown in the footer of all app pages">Footer Text</FieldLabel>
              <Input value={form.footer_text ?? ''} onChange={v => set('footer_text', v)}
                placeholder="\u00a9 2025 Bansal Classes. All rights reserved." />
            </div>
          </div>

          <hr className="border-gray-100 dark:border-gray-800" />
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Social Media</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <FieldLabel>Instagram</FieldLabel>
              <div className="flex items-center gap-2">
                <Instagram size={16} className="text-pink-400 flex-shrink-0" />
                <Input value={form.instagram_url ?? ''} onChange={v => set('instagram_url', v)} placeholder="https://instagram.com/…" />
              </div>
            </div>
            <div>
              <FieldLabel>YouTube</FieldLabel>
              <div className="flex items-center gap-2">
                <Youtube size={16} className="text-red-500 flex-shrink-0" />
                <Input value={form.youtube_url ?? ''} onChange={v => set('youtube_url', v)} placeholder="https://youtube.com/@…" />
              </div>
            </div>
            <div>
              <FieldLabel>Facebook</FieldLabel>
              <div className="flex items-center gap-2">
                <Facebook size={16} className="text-blue-500 flex-shrink-0" />
                <Input value={form.facebook_url ?? ''} onChange={v => set('facebook_url', v)} placeholder="https://facebook.com/…" />
              </div>
            </div>
            <div>
              <FieldLabel hint="For WhatsApp widget. Include country code, no + (e.g. 919876543210)">WhatsApp</FieldLabel>
              <div className="flex items-center gap-2">
                <MessageCircle size={16} className="text-green-500 flex-shrink-0" />
                <Input value={form.whatsapp_number ?? ''} onChange={v => set('whatsapp_number', v)}
                  placeholder="919876543210" />
              </div>
            </div>
          </div>

          {/* Contact card preview */}
          {(form.phone || form.email || form.address) && (
            <div className="p-4 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/40 space-y-2">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Contact Card Preview</p>
              <div className="flex flex-wrap gap-4 text-xs text-gray-700 dark:text-gray-300">
                {form.phone    && <span className="flex items-center gap-1.5"><Smartphone size={12} />{form.phone}</span>}
                {form.email    && <span className="flex items-center gap-1.5"><Mail size={12} />{form.email}</span>}
                {form.address  && <span className="flex items-center gap-1.5"><MapPin size={12} />{form.address}</span>}
              </div>
            </div>
          )}

          <SaveBar status={saveStatus} errorMsg={errorMsg} onSave={handleSave} isDirty={isDirty} />
        </div>
      )

      // ── Tab 5: Academic ───────────────────────────────────────────────────────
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
                  text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary,#01696f)]/40 transition">
                {TIMEZONES.map(tz => <option key={tz.value} value={tz.value}>{tz.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <FieldLabel hint="Highlighted on the attendance calendar">Working Days</FieldLabel>
            <div className="flex flex-wrap gap-2 mt-1">
              {WEEKDAYS.map(day => {
                const active = (form.working_days ?? []).includes(day)
                return (
                  <button key={day} type="button"
                    onClick={() => {
                      const curr = form.working_days ?? []
                      set('working_days', active ? curr.filter(d => d !== day) : [...curr, day])
                    }}
                    className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all duration-150 ${
                      active
                        ? 'text-white border-transparent scale-105'
                        : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:border-gray-400'
                    }`}
                    style={active ? { background: form.primary_color ?? '#01696f' } : {}}
                  >
                    {day}
                  </button>
                )
              })}
            </div>
            <p className="text-xs text-gray-500 mt-1.5">{(form.working_days ?? []).length} days selected</p>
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
                  text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary,#01696f)]/40 transition">
                {CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel hint="Auto-filled from currency — edit only if needed">Currency Symbol</FieldLabel>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-[var(--primary,#01696f)] w-8 text-center">{form.fee_currency_symbol ?? '\u20b9'}</span>
                <Input value={form.fee_currency_symbol ?? '\u20b9'} onChange={v => set('fee_currency_symbol', v)} placeholder="\u20b9" />
              </div>
            </div>
          </div>
          <Toggle checked={form.allow_student_self_register ?? false}
            onChange={v => set('allow_student_self_register', v)}
            label="Allow student self-registration"
            description="Students can sign up themselves from the login page without admin invite" />
          <SaveBar status={saveStatus} errorMsg={errorMsg} onSave={handleSave} isDirty={isDirty} />
        </div>
      )

      // ── Tab 6: Feature Flags ──────────────────────────────────────────────────
      case 'features': return (
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800">
            <Sparkles size={16} className="text-blue-500 flex-shrink-0" />
            <p className="text-xs text-blue-700 dark:text-blue-300">
              Disabled features are hidden from both admin and student navigation immediately after saving. No students are affected until you save.
            </p>
          </div>
          <div className="space-y-2">
            {([
              { key: 'feature_timetable'     as const, label: 'Timetable',       desc: 'Class schedules and period timetables',          icon: <Calendar size={16} /> },
              { key: 'feature_exams'         as const, label: 'Exams & Results', desc: 'Exam management, mark entry, and result cards',   icon: <ClipboardList size={16} /> },
              { key: 'feature_resources'     as const, label: 'Resources',       desc: 'Study materials, notes, and PDF uploads',         icon: <BookOpen size={16} /> },
              { key: 'feature_announcements' as const, label: 'Announcements',   desc: 'Notices and broadcasts to students',              icon: <Bell size={16} /> },
              { key: 'feature_attendance'    as const, label: 'Attendance',      desc: 'Daily attendance tracking and reports',           icon: <Clock size={16} /> },
              { key: 'feature_fees'          as const, label: 'Fee Management',  desc: 'Fee collection, receipts, and ledger',            icon: <CreditCard size={16} /> },
            ]).map(({ key, label, desc, icon }) => (
              <FeatureFlagCard key={key} icon={icon} label={label} desc={desc} featureKey={key}
                value={form[key] ?? true} onChange={v => set(key, v)} />
            ))}
          </div>
          {/* Features summary */}
          <div className="flex flex-wrap gap-2 pt-2">
            {(['feature_timetable','feature_exams','feature_resources','feature_announcements','feature_attendance','feature_fees'] as const).map(k => (
              <span key={k} className={`text-xs px-2 py-1 rounded-full font-medium ${
                form[k] ?? true
                  ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-500 line-through'
              }`}>{k.replace('feature_','').replace('_',' ')}</span>
            ))}
          </div>
          <SaveBar status={saveStatus} errorMsg={errorMsg} onSave={handleSave} isDirty={isDirty} />
        </div>
      )

      // ── Tab 7: System ─────────────────────────────────────────────────────────
      case 'system': return (
        <div className="space-y-5">
          <SectionCard title="Maintenance Mode" accent="amber">
            <p className="text-xs text-amber-700 dark:text-amber-300">
              When enabled, students and non-admin users see a maintenance page. Admins can still log in and use the portal normally.
            </p>
            <Toggle checked={form.maintenance_mode ?? false} onChange={v => set('maintenance_mode', v)}
              label="Enable maintenance mode" />
            {form.maintenance_mode && (
              <div>
                <FieldLabel hint="Message shown to students during maintenance">Maintenance Message</FieldLabel>
                <Textarea value={form.maintenance_message ?? ''} onChange={v => set('maintenance_message', v)}
                  placeholder="We are currently down for scheduled maintenance. We\'ll be back soon!" rows={2} />
              </div>
            )}
            {form.maintenance_mode && (
              <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-100 dark:bg-amber-900/40 text-xs text-amber-800 dark:text-amber-200">
                <AlertCircle size={13} />
                Maintenance mode is currently <strong>active</strong>. Students will see a maintenance page.
              </div>
            )}
          </SectionCard>

          <SectionCard title="Data Export">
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
          </SectionCard>

          <SectionCard title="Danger Zone" accent="red">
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
          </SectionCard>

          <SaveBar status={saveStatus} errorMsg={errorMsg} onSave={handleSave} isDirty={isDirty} />
        </div>
      )

      default: return null
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Manage your institute’s identity, branding, portal content, and system configuration.
          </p>
        </div>
        {isDirty && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-700 dark:text-amber-300">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            Unsaved changes
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-gray-100 dark:bg-gray-800/60">
        {TABS.map(tab => (
          <button key={tab.id}
            onClick={() => { setActiveTab(tab.id); setSaveStatus('idle'); setErrorMsg(undefined) }}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
              activeTab === tab.id
                ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
            }`}>
            {tab.icon}
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-6 shadow-sm">
        {renderTab()}
      </div>
    </div>
  )
}
