'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient()
const INPUT = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition bg-white'
const LABEL = 'block text-sm font-medium text-gray-700 mb-1'

type Settings = {
  id: string; name: string; slug: string; logo_url: string
  address: string; phone: string; email: string; website: string
  primary_color: string; footer_text: string; academic_year: string
  feature_timetable: boolean; feature_exams: boolean
  feature_resources: boolean; feature_announcements: boolean
}

export default function SettingsPage() {
  const { refreshConfig } = useGlobalConfig()

  const [form, setForm] = useState<Partial<Settings>>({})
  const [settingsId, setSettingsId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [uploadingLogo, setUploadingLogo] = useState(false)

  useEffect(() => {
    supabase.from('tenant_settings').select('*').single()
      .then(({ data }) => {
        if (data) { setForm(data); setSettingsId(data.id) }
        setLoading(false)
      })
  }, [])

  function set(k: string, v: any) { setForm(p => ({ ...p, [k]: v })) }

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
    const { error } = await supabase.storage
      .from('institute-assets')
      .upload(path, logoFile, { upsert: true })
    setUploadingLogo(false)
    if (error) { setError('Logo upload failed: ' + error.message); return null }
    const { data } = supabase.storage.from('institute-assets').getPublicUrl(path)
    return data.publicUrl
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true); setError(''); setSaved(false)

    let logoUrl = form.logo_url ?? null
    if (logoFile) {
      const uploaded = await uploadLogo()
      if (!uploaded) { setSaving(false); return }
      logoUrl = uploaded
    }

    const payload = {
      name: form.name?.trim() || 'My Institute',
      slug: form.slug?.trim() || null,
      logo_url: logoUrl,
      address: form.address?.trim() || null,
      phone: form.phone?.trim() || null,
      email: form.email?.trim() || null,
      website: form.website?.trim() || null,
      primary_color: form.primary_color || '#1d4ed8',
      footer_text: form.footer_text?.trim() || null,
      academic_year: form.academic_year?.trim() || '2025-26',
      feature_timetable: form.feature_timetable ?? true,
      feature_exams: form.feature_exams ?? true,
      feature_resources: form.feature_resources ?? true,
      feature_announcements: form.feature_announcements ?? true,
    }

    const { error } = settingsId
      ? await supabase.from('tenant_settings').update(payload).eq('id', settingsId)
      : await supabase.from('tenant_settings').insert(payload)

    if (error) { setError(error.message); setSaving(false); return }

    if (logoUrl) set('logo_url', logoUrl)
    setLogoFile(null); setLogoPreview(null)

    // Refresh global config so sidebar, title, and all consumers update immediately
    await refreshConfig()

    setSaved(true); setSaving(false)
    setTimeout(() => setSaved(false), 4000)
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto space-y-4 animate-pulse">
        <div className="h-6 bg-gray-200 rounded w-32" />
        {[...Array(6)].map((_,i) => <div key={i} className="h-10 bg-gray-100 rounded-lg" />)}
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Institute Settings</h1>
        <p className="text-sm text-gray-500 mt-0.5">Branding, contact info and feature toggles</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">

        {/* Branding */}
        <Section title="Branding">
          {/* Logo */}
          <div>
            <label className={LABEL}>Institute Logo</label>
            <div className="flex items-center gap-4">
              {(logoPreview || form.logo_url) && (
                <img src={logoPreview ?? form.logo_url!} alt="Logo"
                  className="h-14 w-auto object-contain border border-gray-200 rounded-lg p-1 bg-white" />
              )}
              <label className="cursor-pointer px-4 py-2 border border-gray-300 rounded-lg text-sm
                                text-gray-600 hover:bg-gray-50 transition">
                {uploadingLogo ? 'Uploading…' : logoPreview ? 'Change Logo' : 'Upload Logo'}
                <input type="file" accept="image/*" onChange={handleLogoChange} className="hidden" />
              </label>
              {logoPreview && (
                <button type="button" onClick={() => { setLogoFile(null); setLogoPreview(null) }}
                  className="text-xs text-red-400 hover:underline">Remove</button>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-1">PNG or SVG recommended. Max 2MB.</p>
          </div>

          <div>
            <label className={LABEL}>Institute Name *</label>
            <input value={form.name ?? ''} onChange={e => set('name', e.target.value)}
              placeholder="e.g. My Institute" className={INPUT} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL}>Academic Year</label>
              <input value={form.academic_year ?? ''} onChange={e => set('academic_year', e.target.value)}
                placeholder="2025-26" className={INPUT} />
            </div>
            <div>
              <label className={LABEL}>Primary Color</label>
              <div className="flex items-center gap-2">
                <input type="color" value={form.primary_color ?? '#1d4ed8'}
                  onChange={e => set('primary_color', e.target.value)}
                  className="h-9 w-14 rounded-lg border border-gray-300 cursor-pointer p-0.5" />
                <input value={form.primary_color ?? ''} onChange={e => set('primary_color', e.target.value)}
                  placeholder="#1d4ed8" className={INPUT} />
              </div>
            </div>
          </div>

          <div>
            <label className={LABEL}>Footer Text</label>
            <input value={form.footer_text ?? ''} onChange={e => set('footer_text', e.target.value)}
              placeholder="© 2025 My Institute. All rights reserved." className={INPUT} />
          </div>
        </Section>

        {/* Contact */}
        <Section title="Contact Information">
          <div>
            <label className={LABEL}>Address</label>
            <textarea value={form.address ?? ''} onChange={e => set('address', e.target.value)}
              rows={2} placeholder="Institute address" className={INPUT + ' resize-none'} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL}>Phone</label>
              <input value={form.phone ?? ''} onChange={e => set('phone', e.target.value)}
                placeholder="+91 99999 00000" className={INPUT} />
            </div>
            <div>
              <label className={LABEL}>Email</label>
              <input type="email" value={form.email ?? ''} onChange={e => set('email', e.target.value)}
                placeholder="info@institute.com" className={INPUT} />
            </div>
          </div>
          <div>
            <label className={LABEL}>Website</label>
            <input value={form.website ?? ''} onChange={e => set('website', e.target.value)}
              placeholder="https://yoursite.com" className={INPUT} />
          </div>
        </Section>

        {/* Features */}
        <Section title="Feature Toggles">
          <p className="text-xs text-gray-400 -mt-1">
            Disabled features are hidden from student and admin navigation.
          </p>
          <div className="space-y-3">
            {[
              { key: 'feature_timetable',     label: 'Timetable' },
              { key: 'feature_exams',         label: 'Exams & Results' },
              { key: 'feature_resources',     label: 'Resources / Study Material' },
              { key: 'feature_announcements', label: 'Announcements' },
            ].map(f => (
              <label key={f.key} className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox"
                  checked={(form as any)[f.key] ?? true}
                  onChange={e => set(f.key, e.target.checked)}
                  className="w-4 h-4 rounded accent-blue-600" />
                <span className="text-sm text-gray-700">{f.label}</span>
              </label>
            ))}
          </div>
        </Section>

        {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</p>}
        {saved && <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">✅ Settings saved successfully.</p>}

        <button type="submit" disabled={saving || uploadingLogo}
          className="w-full py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg
                     hover:bg-blue-800 disabled:opacity-50 transition">
          {saving ? 'Saving…' : 'Save Settings'}
        </button>
      </form>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl px-6 py-5 space-y-4">
      <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">{title}</h2>
      {children}
    </div>
  )
}
