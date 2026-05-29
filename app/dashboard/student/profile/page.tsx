'use client'

import { useState, useRef } from 'react'
import { useStudentContext } from '@/context/StudentContext'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { createClient } from '@/lib/supabase/client'

// ─── helpers ────────────────────────────────────────────────────────────────

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

// ─── sub-components ─────────────────────────────────────────────────────────

function FieldRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between px-5 py-3 gap-4">
      <dt className="text-xs font-medium text-gray-400 w-40 flex-shrink-0 pt-0.5 uppercase tracking-wide">
        {label}
      </dt>
      <dd className="text-sm text-gray-800 text-right break-words max-w-xs">
        {value || '—'}
      </dd>
    </div>
  )
}

function SectionCard({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
      <div className="px-5 py-3 border-b border-gray-50 bg-gray-50/60">
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
          {title}
        </h2>
      </div>
      <dl className="divide-y divide-gray-50">{children}</dl>
    </div>
  )
}

// ─── main page ───────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const { student, loaded, error, reload } = useStudentContext()
  const { config } = useGlobalConfig()
  const accent = config?.secondary_color ?? '#059669'

  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ── loading ────────────────────────────────────────────────────────────────
  if (!loaded) {
    return (
      <div className="max-w-2xl mx-auto space-y-4 animate-pulse">
        {/* avatar skeleton */}
        <div className="flex items-center gap-4 mb-6">
          <div className="w-20 h-20 rounded-full bg-gray-200" />
          <div className="space-y-2">
            <div className="h-5 w-40 bg-gray-200 rounded" />
            <div className="h-3 w-24 bg-gray-100 rounded" />
          </div>
        </div>
        <div className="h-48 bg-gray-100 rounded-2xl" />
        <div className="h-32 bg-gray-100 rounded-2xl" />
      </div>
    )
  }

  // ── error / not found ──────────────────────────────────────────────────────
  if (error || !student) {
    return (
      <div className="flex flex-col items-center justify-center h-48 gap-2 text-center">
        <p className="text-sm font-medium text-red-600">
          {error ?? 'Profile not found.'}
        </p>
        <p className="text-xs text-gray-500">
          Please contact your administrator.
        </p>
      </div>
    )
  }

  // ── photo upload ───────────────────────────────────────────────────────────
  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !student) return

    // Validate: image only, max 2 MB
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select an image file.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setUploadError('Image must be under 2 MB.')
      return
    }

    setUploading(true)
    setUploadError(null)

    try {
      const supabase = createClient()
      const ext = file.name.split('.').pop() ?? 'jpg'
      const path = `student-photos/${student.id}.${ext}`

      // Upload to Supabase Storage bucket "student-photos"
      const { error: storageErr } = await supabase.storage
        .from('student-photos')
        .upload(path, file, { upsert: true, contentType: file.type })

      if (storageErr) throw storageErr

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('student-photos')
        .getPublicUrl(path)

      // Save URL back to students row
      const { error: dbErr } = await supabase
        .from('students')
        .update({ profile_image_url: urlData.publicUrl })
        .eq('id', student.id)

      if (dbErr) throw dbErr

      // Refresh context so avatar updates everywhere
      reload()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Upload failed.'
      setUploadError(msg)
    } finally {
      setUploading(false)
    }
  }

  // ─── render ────────────────────────────────────────────────────────────────

  const classDisplay = student.class_level
    ? `Class ${student.class_level}${student.stream ? ` · ${student.stream}` : ''}`
    : student.stream ?? '—'

  return (
    <div className="max-w-2xl mx-auto space-y-5">

      {/* ── Hero row: avatar + name ── */}
      <div className="flex items-center gap-5">
        {/* Avatar with upload overlay */}
        <div className="relative flex-shrink-0 group">
          {student.profile_image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={student.profile_image_url}
              alt={`${student.name} photo`}
              className="w-20 h-20 rounded-full object-cover border-2 border-white shadow"
            />
          ) : (
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center text-white text-2xl font-bold shadow"
              style={{ background: accent }}
            >
              {initials(student.name ?? '?')}
            </div>
          )}

          {/* Upload button — visible on hover */}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            title="Change photo"
            aria-label="Upload profile photo"
            className="
              absolute inset-0 rounded-full flex items-center justify-center
              bg-black/40 opacity-0 group-hover:opacity-100
              transition-opacity duration-200 cursor-pointer
            "
          >
            {uploading ? (
              <svg className="w-5 h-5 text-white animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
              </svg>
            ) : (
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/>
              </svg>
            )}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handlePhotoChange}
          />
        </div>

        {/* Name + meta */}
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-gray-900 truncate">
            {student.name}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {[student.student_code, student.batch_name].filter(Boolean).join(' · ') || '—'}
          </p>
          {/* Account status badge */}
          <span
            className={`inline-flex items-center mt-1.5 px-2 py-0.5 rounded-full text-xs font-medium
              ${student.account_status === 'ACTIVE'
                ? 'bg-green-50 text-green-700'
                : 'bg-red-50 text-red-600'
              }`}
          >
            {student.account_status}
          </span>
        </div>
      </div>

      {/* Upload error */}
      {uploadError && (
        <p className="text-xs text-red-500 -mt-2 ml-25">{uploadError}</p>
      )}

      {/* ── Personal Details ── */}
      <SectionCard title="Personal Details">
        <FieldRow label="Full Name"   value={student.name} />
        <FieldRow label="Gender"      value={student.gender ?? '—'} />
        <FieldRow label="Date of Birth" value={formatDate(student.dob)} />
        <FieldRow label="Phone"       value={student.phone ?? '—'} />
        <FieldRow label="Email"       value={student.email ?? student.login_email ?? '—'} />
        <FieldRow label="Address"     value={student.address ?? '—'} />
      </SectionCard>

      {/* ── Academic Details ── */}
      <SectionCard title="Academic Details">
        <FieldRow label="Student Code"  value={student.student_code} />
        <FieldRow label="Roll Number"   value={student.roll_number ?? '—'} />
        <FieldRow label="Batch"         value={student.batch_name ?? '—'} />
        <FieldRow label="Class / Stream" value={classDisplay} />
        <FieldRow label="School"        value={student.school_name ?? '—'} />
        <FieldRow label="Admission Date" value={formatDate(student.admission_date)} />
      </SectionCard>

      {/* ── Guardian Details ── */}
      <SectionCard title="Guardian Details">
        <FieldRow label="Guardian Name"  value={student.guardian_name ?? '—'} />
        <FieldRow label="Guardian Phone" value={student.guardian_phone ?? '—'} />
      </SectionCard>

      {/* ── Account Info ── */}
      <SectionCard title="Account">
        <FieldRow label="Login Email"  value={student.login_email ?? '—'} />
        <FieldRow label="Login Status" value={student.is_login_enabled ? 'Enabled' : 'Disabled'} />
      </SectionCard>

      <p className="text-xs text-gray-400 text-center pb-4">
        To update your details, please contact your administrator.
      </p>
    </div>
  )
}
