// app/page.tsx
// Public landing page — no auth required. Always shown at /.
// Conversion improvements:
//   - Stats bar (trust signals below hero)
//   - "How It Works" 3-step section
//   - Testimonials section (driven by testimonials_json from DB)
//   - Social media links in footer (instagram, youtube, facebook, whatsapp)
//   - "Book a Demo" / contact CTA section
//   - Sticky mobile bottom bar with primary CTA
//   - "Request a Demo" navbar CTA for prospective institute buyers
// Every visible string comes from tenant_settings via GlobalConfigContext.
// No hardcoded institute name.
//
// BUG FIX: Social / contact fields stored as empty strings ("") in the DB
// must be treated identically to null — otherwise conditional renders fire
// and we get broken <a href=""> anchor tags with no destination.
// All string fields now go through str() which converts "" → null.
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
  Settings,
  Instagram,
  Youtube,
  Facebook,
  MessageCircle,
  UserCheck,
  LayoutDashboard,
  BadgeCheck,
  Star,
  ChevronRight,
  CalendarCheck,
} from 'lucide-react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import AnnouncementBanner from '@/components/AnnouncementBanner'

// ── Helpers ───────────────────────────────────────────────────────────────────
// Normalise a config string field: undefined / null / "" all become null.
function str(v: string | null | undefined): string | null {
  if (!v || v.trim() === '') return null
  return v.trim()
}

// ── Types ─────────────────────────────────────────────────────────────────────
type Testimonial = {
  name: string
  role?: string
  text: string
  rating?: number // 1-5
}

export default function LandingPage() {
  const { config, featureFlags } = useGlobalConfig()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  // ── Config fields ──────────────────────────────────────────────────────────
  const name        = str(config?.name)              ?? 'Institute'
  const tagline     = str(config?.tagline)
  const logoUrl     = str(config?.logo_url)
  const address     = str(config?.address)
  const phone       = str(config?.phone)
  const email       = str(config?.email)
  const website     = str(config?.website)
  const footerText  = str(config?.footer_text)
  const aboutText   = str(config?.about_text)
  const color       = str(config?.primary_color)     ?? '#01696f'
  const secondary   = str(config?.secondary_color)   ?? '#059669'

  const heroTitle    = str(config?.landing_hero_title)    ?? name
  const heroSubtitle = str(config?.landing_hero_subtitle) ?? 'From attendance and exams to fees and resources — fully digital, fully in your control.'
  const heroCta      = str(config?.landing_hero_cta_text) ?? 'Student Portal'

  const admissionOpen    = config?.admission_open     ?? false
  const admissionFormUrl = str(config?.admission_form_url)

  // Social media — all normalised through str() so "" === null
  const instagramUrl = str(config?.instagram_url)
  const youtubeUrl   = str(config?.youtube_url)
  const facebookUrl  = str(config?.facebook_url)
  const whatsappNum  = str(config?.whatsapp_number)
  const whatsappHref = whatsappNum
    ? `https://wa.me/${whatsappNum.replace(/[^0-9]/g, '')}`
    : null

  // Demo CTA href — prefer mailto, fall back to tel
  const demoHref = email
    ? `mailto:${email}?subject=${encodeURIComponent('Demo Request — ' + name)}&body=${encodeURIComponent('Hi,\n\nI would like to request a demo of your institute management platform.\n\nName:\nInstitute Name:\nPhone:\n')}`
    : phone ? `tel:${phone}` : null

  // Testimonials from DB — testimonials_json: [{name, role?, text, rating?}]
  const testimonials: Testimonial[] = Array.isArray(config?.testimonials_json)
    ? (config.testimonials_json as Testimonial[]).filter(t => t?.name && t?.text)
    : []

  // ── Feature flags ──────────────────────────────────────────────────────────
  const showAttendance    = featureFlags.attendance
  const showExams         = featureFlags.exams
  const showFees          = featureFlags.fees
  const showTimetable     = featureFlags.timetable
  const showResources     = featureFlags.resources
  const showAnnouncements = featureFlags.announcements
  const showGrievances    = config?.feature_flags?.['grievances'] ?? true

  const ALL_FEATURES = [
    { show: showAttendance,    Icon: ClipboardList,        title: 'Attendance Tracking',   benefit: 'Never chase attendance sheets again',          desc: 'Mark daily attendance batch-wise. Students see their own record in real time.' },
    { show: showExams,         Icon: FileText,             title: 'Exams & Results',        benefit: 'From marks entry to student report in seconds', desc: 'Create multi-subject exams, enter marks, upload via CSV. Students view performance charts.' },
    { show: showFees,          Icon: IndianRupee,          title: 'Fee Management',         benefit: 'Know exactly who has paid and who hasn\'t',     desc: 'Track installments, due dates, and payment status for every student.' },
    { show: showTimetable,     Icon: CalendarDays,         title: 'Timetable',              benefit: 'One schedule, always up to date for everyone',  desc: 'Publish weekly schedules per batch. Always visible to students and staff.' },
    { show: showResources,     Icon: FolderOpen,           title: 'Study Resources',        benefit: 'All notes and PDFs in one organised place',     desc: 'Upload PDFs, notes, and study material. Students download anytime.' },
    { show: showAnnouncements, Icon: Megaphone,            title: 'Announcements',          benefit: 'Reach every student instantly',                 desc: 'Post notices and updates instantly. Every student sees them on their dashboard.' },
    { show: showGrievances,    Icon: MessageSquareWarning, title: 'Grievance Management',   benefit: 'Students raise concerns, admins resolve them',  desc: 'A structured channel for student complaints and queries. No more missed messages.' },
  ]
  const visibleFeatures = ALL_FEATURES.filter(f => f.show)
  const featuredCard    = visibleFeatures[0] ?? null
  const gridCards       = visibleFeatures.slice(1)

  const enabledModules = visibleFeatures.length
  const hasSocials     = instagramUrl || youtubeUrl || facebookUrl || whatsappHref
  const hasContact     = phone || email || whatsappHref

  return (
    <div
      className="min-h-screen flex flex-col bg-white"
      style={{ opacity: mounted ? 1 : 0, transition: 'opacity 0.4s ease' }}
    >

      {/* ─── NAVBAR ──────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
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

          <div className="flex items-center gap-2">
            {admissionOpen && (
              <span
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
                style={{ background: `${secondary}20`, color: secondary }}
              >
                <span className="h-1.5 w-1.5 rounded-full inline-block" style={{ background: secondary }} />
                Admissions Open
              </span>
            )}

            {/* Request a Demo — visible to prospective institute buyers */}
            {demoHref && (
              <a
                href={demoHref}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border-2 transition hover:-translate-y-0.5"
                style={{ borderColor: color, color }}
              >
                <CalendarCheck size={14} strokeWidth={2.5} />
                Request a Demo
              </a>
            )}

            <Link
              href="/portal?tab=student"
              className="hidden sm:inline-flex px-4 py-2 text-sm font-medium text-gray-700 rounded-lg hover:bg-gray-100 transition"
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

      <AnnouncementBanner context="public" />

      {/* ─── HERO ─────────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden py-20 sm:py-28"
        style={{ background: `linear-gradient(135deg, ${color}ee 0%, ${color}99 100%)` }}
      >
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 text-center text-white">
          {logoUrl && (
            <img src={logoUrl} alt={name} className="h-20 w-auto object-contain mx-auto mb-6 drop-shadow" />
          )}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight tracking-tight">
            {heroTitle}
          </h1>
          <p className="mt-4 text-lg sm:text-xl text-white/80 max-w-2xl mx-auto">
            {heroSubtitle}
          </p>
          {admissionOpen && (
            <div className="mt-5 inline-flex items-center gap-2 px-4 py-2 bg-white/15 border border-white/30 rounded-full text-sm font-medium">
              <span className="h-2 w-2 rounded-full bg-emerald-400 inline-block" />
              Admissions Open
              {admissionFormUrl && (
                <a href={admissionFormUrl} target="_blank" rel="noopener noreferrer"
                  className="underline font-semibold hover:text-white/70 transition">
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

      {/* ─── STATS BAR ────────────────────────────────────────── */}
      {enabledModules > 0 && (
        <div className="bg-white border-b border-gray-100">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-0 sm:divide-x sm:divide-gray-100">
              {[
                { value: `${enabledModules}+`, label: 'Modules included' },
                { value: '100%',               label: 'Digital — no paperwork' },
                { value: '1 screen',           label: 'For your entire institute' },
                { value: 'Real-time',          label: 'Updates for students' },
              ].map(({ value, label }) => (
                <div key={label} className="flex flex-col items-center text-center px-4 py-1">
                  <span className="text-2xl font-extrabold" style={{ color }}>{value}</span>
                  <span className="text-xs text-gray-400 mt-0.5">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ─── FEATURES ─────────────────────────────────────────── */}
      {visibleFeatures.length > 0 && (
        <section className="py-16 sm:py-20 bg-gray-50">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="text-center mb-12">
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
                Run your entire institute from one screen
              </h2>
              <p className="mt-2 text-gray-500 text-base">
                Built specifically for coaching centres. No bloat. No missing pieces.
              </p>
            </div>

            {featuredCard && (() => {
              const { Icon, title, benefit, desc } = featuredCard
              return (
                <div className="mb-5 bg-white rounded-2xl border border-gray-100 p-8 shadow-sm flex flex-col sm:flex-row items-start gap-6">
                  <div
                    className="h-14 w-14 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: `${color}18` }}
                  >
                    <Icon size={26} style={{ color }} strokeWidth={1.75} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color }}>{title}</p>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">{benefit}</h3>
                    <p className="text-gray-500 leading-relaxed">{desc}</p>
                  </div>
                </div>
              )
            })()}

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

      {/* ─── HOW IT WORKS ─────────────────────────────────────── */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">Up and running in minutes</h2>
            <p className="mt-2 text-gray-500">No technical knowledge needed. No lengthy onboarding.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 relative">
            {/* Connector line — desktop only */}
            <div className="hidden sm:block absolute top-8 left-[calc(16.67%+1rem)] right-[calc(16.67%+1rem)] h-px bg-gray-200" />
            {[
              { step: '01', Icon: Settings,        title: 'Configure your institute', desc: 'Add your name, logo, batches, and subjects. Takes under 5 minutes.' },
              { step: '02', Icon: UserCheck,        title: 'Add students & staff',     desc: 'Import via CSV or add one by one. Accounts are created automatically.' },
              { step: '03', Icon: LayoutDashboard,  title: 'Go live instantly',        desc: 'Students log in to their portal. Admins manage everything from the dashboard.' },
            ].map(({ step, Icon, title, desc }) => (
              <div key={step} className="flex flex-col items-center text-center relative">
                <div
                  className="h-16 w-16 rounded-2xl flex items-center justify-center mb-4 shadow-sm z-10 bg-white border-2"
                  style={{ borderColor: color }}
                >
                  <Icon size={26} style={{ color }} strokeWidth={1.75} />
                </div>
                <span className="text-xs font-bold tracking-widest uppercase mb-2" style={{ color }}>
                  Step {step}
                </span>
                <h3 className="font-bold text-gray-900 text-base mb-1">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed max-w-xs">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── ABOUT ────────────────────────────────────────────── */}
      <section className="py-14 sm:py-20 bg-gray-50">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4">About Us</h2>
          {aboutText ? (
            <p className="text-gray-600 leading-relaxed text-base whitespace-pre-line">{aboutText}</p>
          ) : (
            <div className="flex flex-col items-center gap-3 py-8 px-6 rounded-2xl border-2 border-dashed border-gray-200">
              <div className="h-12 w-12 rounded-xl bg-gray-100 flex items-center justify-center">
                <Settings size={22} className="text-gray-400" strokeWidth={1.5} />
              </div>
              <p className="text-gray-500 text-sm max-w-sm">
                Tell students and parents about your institute — add your About section in{' '}
                <a href="/dashboard/admin/settings" className="text-teal-700 font-medium hover:underline">
                  Settings
                </a>.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* ─── TESTIMONIALS ─────────────────────────────────────── */}
      {testimonials.length > 0 && (
        <section className="py-16 sm:py-20 bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="text-center mb-12">
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">What people say</h2>
              <p className="mt-2 text-gray-500">From students, parents, and institute owners.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {testimonials.map((t, i) => (
                <div
                  key={i}
                  className="bg-gray-50 rounded-2xl border border-gray-100 p-6 flex flex-col gap-3"
                >
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, s) => (
                      <Star
                        key={s}
                        size={14}
                        fill={s < (t.rating ?? 5) ? color : 'transparent'}
                        style={{ color }}
                        strokeWidth={1.5}
                      />
                    ))}
                  </div>
                  <p className="text-gray-700 text-sm leading-relaxed flex-1">&ldquo;{t.text}&rdquo;</p>
                  <div className="flex items-center gap-2 mt-1">
                    <div
                      className="h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                      style={{ background: color }}
                    >
                      {t.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{t.name}</p>
                      {t.role && <p className="text-xs text-gray-400">{t.role}</p>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ─── PORTAL CTA CARDS ─────────────────────────────────── */}
      <section className="py-16 sm:py-20 bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">Access your portal</h2>
            <p className="mt-2 text-gray-500">Choose your role to sign in.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <Link
              href="/portal?tab=student"
              className="group flex flex-col items-center gap-4 p-8 rounded-2xl border-2 border-gray-200 hover:border-emerald-400 bg-white hover:bg-emerald-50 transition text-center"
            >
              <div className="h-16 w-16 rounded-2xl bg-emerald-100 group-hover:bg-emerald-200 flex items-center justify-center transition">
                <GraduationCap size={32} className="text-emerald-700" strokeWidth={1.5} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Student Portal</h3>
                <p className="text-sm text-gray-500 mt-1">View attendance, results, fees, timetable and more.</p>
              </div>
              <span className="text-sm font-semibold text-emerald-700 group-hover:underline">Sign in as Student →</span>
            </Link>

            <Link
              href="/portal?tab=admin"
              className="group flex flex-col items-center gap-4 p-8 rounded-2xl border-2 border-gray-200 hover:border-blue-400 bg-white hover:bg-blue-50 transition text-center"
            >
              <div
                className="h-16 w-16 rounded-2xl flex items-center justify-center"
                style={{ background: `${color}20` }}
              >
                <School size={32} style={{ color }} strokeWidth={1.5} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Admin Portal</h3>
                <p className="text-sm text-gray-500 mt-1">Manage students, batches, fees, exams and institute settings.</p>
              </div>
              <span className="text-sm font-semibold group-hover:underline" style={{ color }}>Sign in as Admin →</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ─── CONTACT / DEMO CTA ───────────────────────────────── */}
      {hasContact && (
        <section
          className="py-16 sm:py-20"
          style={{ background: `linear-gradient(135deg, ${color}f0 0%, ${color}cc 100%)` }}
        >
          <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white/20 rounded-full text-xs font-semibold mb-4">
              <BadgeCheck size={13} strokeWidth={2} />
              Get in touch
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold mb-3">
              Want to see it in action?
            </h2>
            <p className="text-white/80 text-base mb-8 max-w-xl mx-auto">
              Reach out and we&apos;ll walk you through the platform — no commitment needed.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 flex-wrap">
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 px-6 py-3 bg-white font-semibold rounded-xl text-sm shadow hover:shadow-md hover:-translate-y-0.5 transition"
                  style={{ color }}
                >
                  <MessageCircle size={16} strokeWidth={2} />
                  Chat on WhatsApp
                </a>
              )}
              {phone && (
                <a
                  href={`tel:${phone}`}
                  className="inline-flex items-center gap-2.5 px-6 py-3 bg-white/20 hover:bg-white/30 border border-white/40 text-white font-semibold rounded-xl text-sm hover:-translate-y-0.5 transition"
                >
                  <Phone size={16} strokeWidth={2} />
                  {phone}
                </a>
              )}
              {email && !whatsappHref && (
                <a
                  href={`mailto:${email}`}
                  className="inline-flex items-center gap-2.5 px-6 py-3 bg-white/20 hover:bg-white/30 border border-white/40 text-white font-semibold rounded-xl text-sm hover:-translate-y-0.5 transition"
                >
                  <Mail size={16} strokeWidth={2} />
                  {email}
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ─── FOOTER ───────────────────────────────────────────── */}
      <footer className="mt-auto border-t border-gray-100 bg-gray-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <div className="flex flex-col sm:flex-row justify-between gap-8">
            {/* Left: branding */}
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

            {/* Right: contact + socials */}
            <div className="flex flex-col gap-3">
              {(phone || email || website) && (
                <div className="flex flex-col gap-2 text-sm text-gray-500">
                  {phone && (
                    <a href={`tel:${phone}`} aria-label="Call us" className="flex items-center gap-2 hover:text-gray-800 transition">
                      <Phone size={14} className="flex-shrink-0" />
                      {phone}
                    </a>
                  )}
                  {email && (
                    <a href={`mailto:${email}`} aria-label="Email us" className="flex items-center gap-2 hover:text-gray-800 transition">
                      <Mail size={14} className="flex-shrink-0" />
                      {email}
                    </a>
                  )}
                  {website && (
                    <a href={website} target="_blank" rel="noopener noreferrer" aria-label="Visit website" className="flex items-center gap-2 hover:text-gray-800 transition">
                      <Globe size={14} className="flex-shrink-0" />
                      {website}
                    </a>
                  )}
                </div>
              )}

              {/* Social icons — only rendered when URLs are actually configured */}
              {hasSocials && (
                <div className="flex items-center gap-3 mt-1">
                  {instagramUrl && (
                    <a href={instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Instagram"
                      className="h-8 w-8 flex items-center justify-center rounded-lg bg-gray-100 hover:bg-pink-100 hover:text-pink-600 text-gray-500 transition">
                      <Instagram size={15} strokeWidth={1.75} />
                    </a>
                  )}
                  {youtubeUrl && (
                    <a href={youtubeUrl} target="_blank" rel="noopener noreferrer" aria-label="YouTube"
                      className="h-8 w-8 flex items-center justify-center rounded-lg bg-gray-100 hover:bg-red-100 hover:text-red-600 text-gray-500 transition">
                      <Youtube size={15} strokeWidth={1.75} />
                    </a>
                  )}
                  {facebookUrl && (
                    <a href={facebookUrl} target="_blank" rel="noopener noreferrer" aria-label="Facebook"
                      className="h-8 w-8 flex items-center justify-center rounded-lg bg-gray-100 hover:bg-blue-100 hover:text-blue-600 text-gray-500 transition">
                      <Facebook size={15} strokeWidth={1.75} />
                    </a>
                  )}
                  {whatsappHref && (
                    <a href={whatsappHref} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"
                      className="h-8 w-8 flex items-center justify-center rounded-lg bg-gray-100 hover:bg-green-100 hover:text-green-600 text-gray-500 transition">
                      <MessageCircle size={15} strokeWidth={1.75} />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-gray-200 text-xs text-gray-400 text-center">
            {footerText ?? `© ${new Date().getFullYear()} ${name}. All rights reserved.`}
          </div>
        </div>
      </footer>

      {/* ─── STICKY MOBILE CTA ────────────────────────────────── */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 z-40 px-4 pb-safe pb-4 pt-3 bg-white border-t border-gray-100 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        <Link
          href="/portal?tab=student"
          className="flex items-center justify-center gap-2 w-full py-3.5 rounded-xl font-semibold text-sm text-white shadow-md hover:opacity-90 active:scale-[0.98] transition"
          style={{ background: color }}
        >
          <GraduationCap size={17} strokeWidth={2} />
          Student Login
          <ChevronRight size={15} strokeWidth={2.5} />
        </Link>
      </div>

      {/* Bottom padding on mobile so sticky bar doesn't overlap footer */}
      <div className="sm:hidden h-20" />

    </div>
  )
}
