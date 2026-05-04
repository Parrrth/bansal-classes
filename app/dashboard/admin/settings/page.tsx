'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type SettingsForm = {
  name: string
  slug: string
  address: string
  phone: string
  email: string
  website: string
  footer_text: string
  academic_year: string
  timezone: string
  primary_color: string
  logo_url: string
  feature_timetable: boolean
  feature_exams: boolean
  feature_resources: boolean
  feature_announcements: boolean
}

type StringFieldKey = 'name' | 'slug' | 'address' | 'phone' | 'email' | 'website' | 'footer_text' | 'academic_year' | 'timezone' | 'primary_color' | 'logo_url'
type BooleanFieldKey = 'feature_timetable' | 'feature_exams' | 'feature_resources' | 'feature_announcements'

export default function SettingsPage() {
  const { refreshConfig } = useGlobalConfig()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [form, setForm] = useState<SettingsForm>({
    name: '', slug: '', address: '', phone: '', email: '', website: '',
    footer_text: '', academic_year: '', timezone: 'Asia/Kolkata',
    primary_color: '#01696f', logo_url: '',
    feature_timetable: true, feature_exams: true,
    feature_resources: true, feature_announcements: true,
  })

  const [tenantId, setTenantId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.from('tenant_settings').select('*').single()
      if (!data) return
      setTenantId(data.id ?? null)
      setForm({
        name: data.name ?? '',
        slug: data.slug ?? '',
        address: data.address ?? '',
        phone: data.phone ?? '',
        email: data.email ?? '',
        website: data.website ?? '',
        footer_text: data.footer_text ?? '',
        academic_year: data.academic_year ?? '',
        timezone: data.timezone ?? 'Asia/Kolkata',
        primary_color: data.primary_color ?? '#01696f',
        logo_url: data.logo_url ?? '',
        feature_timetable: data.feature_timetable ?? true,
        feature_exams: data.feature_exams ?? true,
        feature_resources: data.feature_resources ?? true,
        feature_announcements: data.feature_announcements ?? true,
      })
    }
    load()
  }, [])

  const setStr = (key: StringFieldKey, val: string) =>
    setForm(f => ({ ...f, [key]: val }))

  const setBool = (key: BooleanFieldKey, val: boolean) =>
    setForm(f => ({ ...f, [key]: val }))

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setMessage('')

    const ext = file.name.split('.').pop()
    const path = `logos/logo-${Date.now()}.${ext}`

    const { error: uploadError } = await supabase.storage
      .from('institute-assets')
      .upload(path, file, { upsert: true })

    if (uploadError) {
      setMessage('Logo upload failed: ' + uploadError.message)
      setUploading(false)
      return
    }

    const { data: urlData } = supabase.storage
      .from('institute-assets')
      .getPublicUrl(path)

    setStr('logo_url', urlData.publicUrl)
    setUploading(false)
    setMessage('Logo uploaded! Save settings to apply.')
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setMessage('')

    const result = tenantId
      ? await supabase.from('tenant_settings').update(form).eq('id', tenantId)
      : await supabase.from('tenant_settings').insert(form)

    setSaving(false)
    if (result.error) { setMessage(result.error.message); return }
    await refreshConfig()
    setMessage('Settings saved successfully!')
  }

  const field = (key: StringFieldKey, label: string, type = 'text', placeholder = '') => (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input
        type={type}
        value={form[key]}
        onChange={e => setStr(key, e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
      />
    </div>
  )

  const toggle = (key: BooleanFieldKey, label: string) => (
    <label className="flex items-center gap-3 cursor-pointer">
      <input
        type="checkbox"
        checked={form[key]}
        onChange={e => setBool(key, e.target.checked)}
        className="w-4 h-4 rounded accent-teal-600"
      />
      <span className="text-sm text-gray-700">{label}</span>
    </label>
  )

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Institute Settings</h1>

      {message && (
        <p className={`mb-4 text-sm px-4 py-2 rounded-lg ${message.includes('successfully') ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
          {message}
        </p>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        {/* Branding */}
        <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <h2 className="font-semibold text-gray-700">Branding</h2>

          {/* Logo upload */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Logo</label>
            {form.logo_url && (
              <img
                src={form.logo_url}
                alt="Institute logo"
                className="h-14 object-contain mb-3 rounded border border-gray-200 p-1"
              />
            )}
            <div className="flex gap-3 items-center">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition"
              >
                {uploading ? 'Uploading...' : 'Upload Logo'}
              </button>
              {form.logo_url && (
                <button
                  type="button"
                  onClick={() => setStr('logo_url', '')}
                  className="text-xs text-red-400 hover:text-red-600"
                >
                  Remove
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="hidden"
            />
            <p className="text-xs text-gray-400 mt-1">PNG, JPG, SVG — max 2MB</p>
          </div>

          {field('name', 'Institute Name *', 'text', 'Bansal Classes')}
          {field('slug', 'Slug', 'text', 'bansal-classes')}
          {field('primary_color', 'Primary Color', 'color')}
          {field('academic_year', 'Academic Year', 'text', '2025-26')}
          {field('footer_text', 'Footer Text', 'text', '© 2025 Bansal Classes')}
          {field('timezone', 'Timezone', 'text', 'Asia/Kolkata')}
        </section>

        {/* Contact */}
        <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <h2 className="font-semibold text-gray-700">Contact Details</h2>
          {field('address', 'Address')}
          {field('phone', 'Phone', 'tel', '+91 99999 00000')}
          {field('email', 'Email', 'email', 'info@institute.com')}
          {field('website', 'Website', 'url', 'https://yoursite.com')}
        </section>

        {/* Feature flags */}
        <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
          <h2 className="font-semibold text-gray-700">Feature Flags</h2>
          {toggle('feature_timetable', 'Enable Timetable')}
          {toggle('feature_exams', 'Enable Exams & Results')}
          {toggle('feature_resources', 'Enable Resources')}
          {toggle('feature_announcements', 'Enable Announcements')}
        </section>

        <button
          type="submit"
          disabled={saving}
          className="w-full bg-teal-600 text-white py-2.5 rounded-lg font-semibold hover:bg-teal-700 disabled:opacity-50 transition"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>
    </div>
  )
}