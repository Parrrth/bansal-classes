// app/page.tsx
// Public landing page — no auth required. Always shown at /.
// Every visible string comes from tenant_settings via GlobalConfigContext.
// Fixes applied:
//   H-2: Replaced all emoji icons with Lucide SVG icons
//   H-3: Removed decorative gradient blobs from hero
//   H-4: Redesigned features section — bento layout, benefit-led copy
//   H-8: Rewrote landing copy (hero subtitle, section headings)
//   M-5: Removed animate-pulse from Admissions Open badge
//   L-1: Replaced emoji contact links in footer with Lucide icons
//   L-2: Added hover:border-blue-400 to admin portal card (matches student card pattern)
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ClipboardList,
  FileText,
  IndianRupee,
  CalendarDays,
  FolderOpen,
  Megaphone,
  MessageSquareWarning,
  GraduationCap,
  School,
  Phone,
  Mail,
  Globe,
} from 'lucide-react'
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

  // Landing hero
  const heroTitle    = config?.landing_hero_title    || name
  const heroSubtitle = config?.landing_hero_subtitle || 'From attendance and exams to fees and resources — fully digital, fully in your control.'
  const heroCta      = config?.landing_hero_cta_text || 'Student Portal'

  // Admissions
  const admissionOpen    = config?.admission_open     ?? false
  const admissionFormUrl = config?.admission_form_url ?? null

  // Feature flags
  const showAttendance    = config?.feature_attendance    ?? true
  const showExams         = config?.feature_exams         ?? true
  const showFees          = config?.feature_fees          ?? true
  const showTimetable     = config?.feature_timetable     ?? true
  const showResources     = config?.feature_resources     ?? true
  const showAnnouncements = config?.feature_announcements ?? true
  const showGrievances    = config?.feature_grievances    ?? true

  // Feature definitions — Lucide icons, benefit-led descriptions
  // H-2: All icons are now Lucide SVGs (no emoji)
  // H-4: Each feature has a short benefit headline + a detail line
  const ALL_FEATURES = [
    {
      show: showAttendance,
      Icon: ClipboardList,
      title: 'Attendance Tracking',
      benefit: 'Never chase attendance sheets again',
      desc: 'Mark daily attendance batch-wise. Students see their own record in real time.',
      // H-4: Span full width on desktop as the featured hero card
      featured: true,
    },
    {
      show: showExams,
      Icon: FileText,
      title: 'Exams & Results',
      benefit: 'From marks entry to student report in seconds',
      desc: 'Create multi-subject exams, enter marks, upload via CSV. Students view performance charts.',
      featured: false,
    },
    {
      show: showFees,
      Icon: IndianRupee,
      title: 'Fee Management',
      benefit: 'Know exactly who has paid and who hasn\'t',
      desc: 'Track installments, due dates, and payment status for every student.',
      featured: false,
    },
    {
      show: showTimetable,
      Icon: CalendarDays,
      title: 'Timetable',
      benefit: 'One schedule, always up to date for everyone',
      desc: 'Publish weekly schedules per batch. Always visible to students and staff.',
      featured: false,
    },
    {
      show: showResources,
      Icon: FolderOpen,
      title: 'Study Resources',
      benefit: 'All notes and PDFs in one organised place',
      desc: 'Upload PDFs, notes, and study material. Students download anytime.',
      featured: false,
    },
    {
      show: showAnnouncements,
      Icon: Megaphone,
      title: 'Announcements',
      benefit: 'Reach every student instantly',
      desc: 'Post notices and updates instantly. Every student sees them on their dashboard.',
      featured: false,
    },
    {
      show: showGrievances,
      Icon: MessageSquareWarning,
      title: 'Grievance Management',
      benefit: 'Students raise concerns, admins resolve them',
      desc: 'A structured channel for student complaints and queries. No more missed messages.',
      featured: false,
    },
  ]
  const visibleFeatures = ALL_FEATURES.filter(f => f.show)
  // H-4: Featured card is the first visible feature; rest are in the grid
  const featuredCard = visibleFeatures[0] ?? null
  const gridCards    = visibleFeatures.slice(1)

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
            {/* M-5: Removed animate-pulse — replaced with static solid dot badge */}
            {admissionOpen && (
              <span
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
                style={{ background: `${secondary}20`, color: secondary }}
              >
                <span className="h-1.5 w-1.5 rounded-full inline-block" style={{ background: secondary }} />
                Admissions Open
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

      {/* ─── URGENT ANNOUNCEMENT BANNER ──────────────────────── */}
      <AnnouncementBanner context="public" />

      {/* ─── HERO ─────────────────────────────────────────────── */}
      {/* H-3: Removed decorative blobs — clean gradient only */}
      <section
        className="relative overflow-hidden py-20 sm:py-28"
        style={{
          background: `linear-gradient(135deg, ${color}ee 0%, ${color}99 100%)`,
        }}
      >
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 text-center text-white">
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

          {/* H-8: More specific, benefit-led subtitle */}
          <p className="mt-4 text-lg sm:text-xl text-white/80 max-w-2xl mx-auto">
            {heroSubtitle}
          </p>

          {/* Admissions Open CTA */}
          {admissionOpen && (
            <div className="mt-5 inline-flex items-center gap-2 px-4 py-2 bg-white/15 border border-white/30 rounded-full text-sm font-medium">
              <span className="h-2 w-2 rounded-full bg-emerald-400 inline-block" />
              Admissions Open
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

      {/* ─── FEATURES — BENTO LAYOUT ──────────────────────────── */}
      {/* H-4: Replaced symmetric 3-col grid with featured card + supporting grid */}
      {visibleFeatures.length > 0 && (
        <section className="py-16 sm:py-20 bg-gray-50">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">

            {/* H-8: More compelling section copy */}
            <div className="text-center mb-12">
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
                Run your entire institute from one screen
              </h2>
              <p className="mt-2 text-gray-500 text-base">
                Built specifically for coaching centres. No bloat. No missing pieces.
              </p>
            </div>

            {/* Featured card — full width, more prominent */}
            {featuredCard && (() => {
              const { Icon, title, benefit, desc } = featuredCard
              return (
                <div
                  className="mb-5 bg-white rounded-2xl border border-gray-100 p-8 shadow-sm flex flex-col sm:flex-row items-start gap-6"
                >
                  <div
                    className="h-14 w-14 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: `${color}18` }}
                  >
                    <Icon size={26} style={{ color }} strokeWidth={1.75} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color }}>
                      {title}
                    </p>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">{benefit}</h3>
                    <p className="text-gray-500 leading-relaxed">{desc}</p>
                  </div>
                </div>
              )
            })()}

            {/* Supporting grid */}
            {gridCards.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {gridCards.map(({ Icon, title, benefit, desc }) => (
                  <div
                    key={title}
                    className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition"
                  >
                    <div
                      className="h-11 w-11 rounded-xl flex items-center justify-center mb-4"
                      style={{ background: `${color}18` }}
                    >
                      <Icon size={22} style={{ color }} strokeWidth={1.75} />
                    </div>
                    <p className="text-xs font-semibold uppercase tracking-widest mb-1 text-gray-400">{title}</p>
                    <h3 className="font-semibold text-gray-900 mb-1.5 leading-snug">{benefit}</h3>
                    <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ─── ABOUT SECTION ────────────────────────────────────── */}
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
              <div className="h-16 w-16 rounded-2xl bg-emerald-100 group-hover:bg-emerald-200 flex items-center justify-center transition">
                {/* H-2: Replaced 🎓 emoji with Lucide GraduationCap */}
                <GraduationCap size={32} className="text-emerald-700" strokeWidth={1.5} />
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
            {/* L-2: Added hover:border-blue-400 to match student card hover pattern */}
            <Link
              href="/portal?tab=admin"
              className="group flex flex-col items-center gap-4 p-8 rounded-2xl border-2 border-gray-200 hover:border-blue-400 bg-white hover:bg-blue-50 transition text-center"
            >
              <div
                className="h-16 w-16 rounded-2xl flex items-center justify-center"
                style={{ background: `${color}20` }}
              >
                {/* H-2: Replaced 🏫 emoji with Lucide School */}
                <School size={32} style={{ color }} strokeWidth={1.5} />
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

            {/* L-1: Replaced emoji contact links with Lucide SVG icons + aria-labels */}
            {(phone || email || website) && (
              <div className="flex flex-col gap-2 text-sm text-gray-500">
                {phone && (
                  <a
                    href={`tel:${phone}`}
                    aria-label="Call us"
                    className="flex items-center gap-2 hover:text-gray-800 transition"
                  >
                    <Phone size={14} className="flex-shrink-0" />
                    {phone}
                  </a>
                )}
                {email && (
                  <a
                    href={`mailto:${email}`}
                    aria-label="Email us"
                    className="flex items-center gap-2 hover:text-gray-800 transition"
                  >
                    <Mail size={14} className="flex-shrink-0" />
                    {email}
                  </a>
                )}
                {website && (
                  <a
                    href={website}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Visit website"
                    className="flex items-center gap-2 hover:text-gray-800 transition"
                  >
                    <Globe size={14} className="flex-shrink-0" />
                    {website}
                  </a>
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
