// app/page.tsx
// Public landing page — no auth required. Always shown at /.
// Every visible string comes from tenant_settings via GlobalConfigContext.
// Step 8: All login links now point directly to /portal?tab=admin or
// /portal?tab=student. The old /login and /login/student routes still exist
// as server-side redirects for bookmark/SEO compat, but we no longer use them.
// Step 12: AnnouncementBanner injected below navbar (context="public").
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import AnnouncementBanner from '@/components/AnnouncementBanner'

export default function LandingPage() {
  const { config } = useGlobalConfig()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  // ── Pull every value from DB-backed config ──────────────────────────────
  const name        = config?.name              ?? 'Institute'
  const tagline     = config?.tagline           ?? null
  const logoUrl     = config?.logo_url          ?? null
  const address     = config?.address           ?? null
  const phone       = config?.phone             ?? null
  const email       = config?.email             ?? null
  const website     = config?.website           ?? null
  const footerText  = config?.footer_text       ?? null
  const aboutText   = config?.about_text        ?? null
  const color       = config?.primary_color     ?? '#01696f'
  const secondary   = config?.secondary_color   ?? '#059669'

  // Landing hero — uses settings values, falls back to sensible defaults
  const heroTitle    = config?.landing_hero_title    || name
  const heroSubtitle = config?.landing_hero_subtitle || 'The complete digital management portal for your coaching institute.'
  const heroCta      = config?.landing_hero_cta_text || 'Student Portal'

  // Admissions
  const admissionOpen    = config?.admission_open     ?? false
  const admissionFormUrl = config?.admission_form_url ?? null

  // Feature flags — controls which feature cards are shown
  const showAttendance    = config?.feature_attendance    ?? true
  const showExams         = config?.feature_exams         ?? true
  const showFees          = config?.feature_fees          ?? true
  const showTimetable     = config?.feature_timetable     ?? true
  const showResources     = config?.feature_resources     ?? true
  const showAnnouncements = config?.feature_announcements ?? true

  const ALL_FEATURES = [
    {
      show: showAttendance,
      icon: '✅',
      title: 'Attendance Tracking',
      desc: 'Mark daily attendance batch-wise. Students see their own record in real time.',
    },
    {
      show: showExams,
      icon: '📝',
      title: 'Exams & Results',
      desc: 'Create multi-subject exams, enter marks, upload via CSV. Students view performance charts.',
    },
    {
      show: showFees,
      icon: '💰',
      title: 'Fee Management',
      desc: 'Track installments, due dates, and payment status for every student.',
    },
    {
      show: showTimetable,
      icon: '🗓️',
      title: 'Timetable',
      desc: 'Publish weekly schedules per batch. Always visible to students and staff.',
    },
    {
      show: showResources,
      icon: '📁',
      title: 'Study Resources',
      desc: 'Upload PDFs, notes, and study material. Students download anytime.',
    },
    {
      show: showAnnouncements,
      icon: '📢',
      title: 'Announcements',
      desc: 'Post notices and updates instantly. Every student sees them on their dashboard.',
    },
  ]
  const visibleFeatures = ALL_FEATURES.filter(f => f.show)

  return (
    <div
      className="min-h-screen flex flex-col bg-white"
      style={{ opacity: mounted ? 1 : 0, transition: 'opacity 0.4s ease' }}
    >

      {/* ─── NAVBAR ──────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">

          {/* Logo + Name */}
          <div className="flex items-center gap-3">
            {logoUrl ? (
              <img src={logoUrl} alt={name} className="h-9 w-auto object-contain" />
            ) : (
              <div
                className="h-9 w-9 rounded-lg flex items-center justify-center text-white font-bold text-sm"
                style={{ background: color }}
              >
                {name.charAt(0)}
              </div>
            )}
            <div className="leading-tight">
              <span className="font-semibold text-gray-900 text-base block">{name}</span>
              {tagline && <span className="text-xs text-gray-400 block">{tagline}</span>}
            </div>
          </div>

          {/* Nav buttons + Admission badge */}
          <div className="flex items-center gap-2">
            {admissionOpen && (
              <span
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold animate-pulse"
                style={{ background: `${secondary}20`, color: secondary }}
              >
                🟢 Admissions Open
              </span>
            )}
            <Link
              href="/portal?tab=student"
              className="px-4 py-2 text-sm font-medium text-gray-700 rounded-lg hover:bg-gray-100 transition"
            >
              Student Login
            </Link>
            <Link
              href="/portal?tab=admin"
              className="px-4 py-2 text-sm font-semibold text-white rounded-lg transition hover:opacity-90"
              style={{ background: color }}
            >
              Admin Login
            </Link>
          </div>
        </div>
      </header>

      {/* ─── URGENT ANNOUNCEMENT BANNER (public context) ─────── */}
      <AnnouncementBanner context="public" className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-4" />

      {/* ─── HERO ─────────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden py-20 sm:py-28"
        style={{
          background: `linear-gradient(135deg, ${color}ee 0%, ${color}99 100%)`,
        }}
      >
        {/* Decorative blobs */}
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-white/10 pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-72 h-72 rounded-full bg-white/10 pointer-events-none" />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 text-center text-white">
          {/* Logo big */}
          {logoUrl && (
            <img
              src={logoUrl}
              alt={name}
              className="h-20 w-auto object-contain mx-auto mb-6 drop-shadow"
            />
          )}

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight tracking-tight">
            {heroTitle}
          </h1>

          <p className="mt-4 text-lg sm:text-xl text-white/80 max-w-xl mx-auto">
            {heroSubtitle}
          </p>

          {/* Admissions Open CTA */}
          {admissionOpen && (
            <div className="mt-5 inline-flex items-center gap-2 px-4 py-2 bg-white/15 border border-white/30 rounded-full text-sm font-medium">
              🟢 Admissions Open
              {admissionFormUrl && (
                <a
                  href={admissionFormUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold hover:text-white/70 transition"
                >
                  Apply Now →
                </a>
              )}
            </div>
          )}

          <div className="mt-10 flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/portal?tab=student"
              className="px-8 py-3.5 bg-white font-semibold rounded-xl text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 transition"
              style={{ color }}
            >
              {heroCta} →
            </Link>
            <Link
              href="/portal?tab=admin"
              className="px-8 py-3.5 bg-white/20 hover:bg-white/30 border border-white/40 text-white font-semibold rounded-xl text-sm hover:-translate-y-0.5 transition"
            >
              Admin Portal →
            </Link>
          </div>
        </div>
      </section>

      {/* ─── FEATURES (only shows features that are enabled) ──── */}
      {visibleFeatures.length > 0 && (
        <section className="py-16 sm:py-20 bg-gray-50">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="text-center mb-12">
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
                Everything your institute needs
              </h2>
              <p className="mt-2 text-gray-500 text-base">One platform. Zero paperwork.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {visibleFeatures.map((f) => (
                <div
                  key={f.title}
                  className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition"
                >
                  <div
                    className="h-12 w-12 rounded-xl flex items-center justify-center text-2xl mb-4"
                    style={{ background: `${color}18` }}
                  >
                    {f.icon}
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-1.5">{f.title}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ─── ABOUT SECTION (only if about_text is set) ─────────── */}
      {aboutText && (
        <section className="py-14 sm:py-20 bg-white">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4">About Us</h2>
            <p className="text-gray-600 leading-relaxed text-base whitespace-pre-line">{aboutText}</p>
          </div>
        </section>
      )}

      {/* ─── PORTAL CTA CARDS ─────────────────────────────────── */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">Access your portal</h2>
            <p className="mt-2 text-gray-500">Choose your role to sign in.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* Student card */}
            <Link
              href="/portal?tab=student"
              className="group flex flex-col items-center gap-4 p-8 rounded-2xl border-2 border-gray-200 hover:border-emerald-400 bg-white hover:bg-emerald-50 transition text-center"
            >
              <div className="h-16 w-16 rounded-2xl bg-emerald-100 group-hover:bg-emerald-200 flex items-center justify-center text-3xl transition">
                🎓
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Student Portal</h3>
                <p className="text-sm text-gray-500 mt-1">View attendance, results, fees, timetable and more.</p>
              </div>
              <span className="text-sm font-semibold text-emerald-700 group-hover:underline">
                Sign in as Student →
              </span>
            </Link>

            {/* Admin card */}
            <Link
              href="/portal?tab=admin"
              className="group flex flex-col items-center gap-4 p-8 rounded-2xl border-2 border-gray-200 bg-white transition text-center hover:bg-blue-50"
            >
              <div
                className="h-16 w-16 rounded-2xl flex items-center justify-center text-3xl"
                style={{ background: `${color}20` }}
              >
                🏫
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Admin Portal</h3>
                <p className="text-sm text-gray-500 mt-1">Manage students, batches, fees, exams and institute settings.</p>
              </div>
              <span
                className="text-sm font-semibold group-hover:underline"
                style={{ color }}
              >
                Sign in as Admin →
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* ─── FOOTER ───────────────────────────────────────────── */}
      <footer className="mt-auto border-t border-gray-100 bg-gray-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <div className="flex flex-col sm:flex-row justify-between gap-6">

            {/* Brand */}
            <div className="flex items-start gap-3">
              {logoUrl ? (
                <img src={logoUrl} alt={name} className="h-8 w-auto object-contain mt-0.5" />
              ) : (
                <div
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-white font-bold text-xs flex-shrink-0"
                  style={{ background: color }}
                >
                  {name.charAt(0)}
                </div>
              )}
              <div>
                <p className="font-semibold text-gray-900">{name}</p>
                {tagline && <p className="text-xs text-gray-400 mt-0.5">{tagline}</p>}
                {address && <p className="text-xs text-gray-500 mt-0.5 max-w-xs">{address}</p>}
              </div>
            </div>

            {/* Contact */}
            {(phone || email || website) && (
              <div className="flex flex-col gap-1.5 text-sm text-gray-500">
                {phone   && <a href={`tel:${phone}`}    className="hover:text-gray-800 transition">📞 {phone}</a>}
                {email   && <a href={`mailto:${email}`} className="hover:text-gray-800 transition">✉️ {email}</a>}
                {website && (
                  <a href={website} target="_blank" rel="noopener noreferrer"
                     className="hover:text-gray-800 transition">🌐 {website}</a>
                )}
              </div>
            )}
          </div>

          <div className="mt-8 pt-6 border-t border-gray-200 text-xs text-gray-400 text-center">
            {footerText
              ? footerText
              : `© ${new Date().getFullYear()} ${name}. All rights reserved.`
            }
          </div>
        </div>
      </footer>

    </div>
  )
}
