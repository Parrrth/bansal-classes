// app/_landing.tsx (rendered by app/page.tsx)
// Public landing page — no auth required. Always shown at /.
//
// Batch 2 — Hero upgrade:
//   Right column: floating 3D browser-frame admin dashboard mock
//   Left column: headline, subtitle, CTAs (responsive, stacks on mobile)
//   Mock uses real data seeded in tenant: 47 students, 5 batches, 13 exams
//
// Previous improvements retained:
//   Stats bar, How It Works, Testimonials, Demo CTA, Social footer,
//   Sticky mobile bar, Request-a-Demo navbar CTA
//
// Option B: Built-in admission enquiry form (no Google Form)
//   - "Apply Now" button opens AdmissionEnquiryForm modal
//   - Submissions stored in Supabase `enquiries` table
//   - Admin reviews submissions at /dashboard/admin/enquiries
//
// Every visible string comes from tenant_settings via GlobalConfigContext.
//
// FIX: Removed mounted/opacity:0 pattern — caused permanent black screen
//      when JS bundle loaded slowly or failed (Safari, slow connections).
//      Page now renders immediately with CSS fade-in animation.
//
// NAV FIX: Added PublicNav server component that dynamically shows
//      About / FAQ / Contact links only when those CMS pages are published.
'use client'

import { useEffect, useState, Suspense } from 'react'
import Link from 'next/link'
import {
  ClipboardList, FileText, IndianRupee, CalendarDays, FolderOpen,
  Megaphone, MessageSquareWarning, GraduationCap, School,
  Phone, Mail, Globe, Settings, Instagram, Youtube, Facebook,
  MessageCircle, UserCheck, LayoutDashboard, BadgeCheck, Star,
  ChevronRight, CalendarCheck,
} from 'lucide-react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import AnnouncementBanner from '@/components/AnnouncementBanner'
import AdmissionEnquiryForm from '@/components/AdmissionEnquiryForm'
import type { FeatureCard, Testimonial } from '@/components/admin/LandingEditors'
import { accentColor, textOn } from '@/lib/colors'
import { studentAccent } from '@/lib/studentAccent'

function str(v: string | null | undefined): string | null {
  if (!v || v.trim() === '') return null
  return v.trim()
}

// ─── Dashboard Mock ────────────────────────────────────────────────────────────

const MOCK_BATCHES = [
  { name: '10th Foundation',   pct: 91 },
  { name: '11th NEET',         pct: 87 },
  { name: '8th Foundation',    pct: 94 },
  { name: 'Class 11 - Sci.',   pct: 83 },
  { name: 'Dropper Special',   pct: 78 },
]

const MOCK_ACTIVITY = [
  { initials: 'AS', name: 'Arjun Sharma',   action: 'Fee paid — ₹12,000',   time: '2m ago',  dot: '#10b981' },
  { initials: 'PV', name: 'Priya Verma',    action: 'Attendance marked',    time: '15m ago', dot: '#6366f1' },
  { initials: 'RK', name: 'Rohit Kumar',    action: 'Exam result uploaded', time: '1h ago',  dot: '#f59e0b' },
]

function DashboardMock({
  color,
  instName,
  instInitial,
}: {
  color: string
  instName: string
  instInitial: string
}) {
  return (
    <div
      className="relative w-full max-w-[520px] mx-auto select-none"
      style={{ perspective: '900px' }}
    >
      <style>{`
        @keyframes floatIn {
          from { opacity: 0; transform: rotateY(-8deg) rotateX(4deg) translateY(32px); }
          to   { opacity: 1; transform: rotateY(-6deg) rotateX(3deg) translateY(0); }
        }
        /* Plays once. An endless float here redrew the hero constantly and made scrolling lag. */
        .dash-mock { animation: floatIn 0.9s ease-out forwards; }
        @keyframes pageFadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .page-fade-in {
          /* backwards, not forwards: a retained transform would make position:fixed
             children anchor to the page instead of the viewport */
          animation: pageFadeIn 0.4s ease-out backwards;
        }
      `}</style>

      {/* Glow behind the card */}
      <div
        className="absolute -inset-12 opacity-30 pointer-events-none"
        style={{ background: `radial-gradient(closest-side, ${color}, transparent)` }}
      />

      {/* Browser chrome + card */}
      <div
        className="dash-mock relative rounded-2xl overflow-hidden shadow-[0_24px_48px_rgba(0,0,0,0.3)]"
      >
        {/* Browser chrome bar */}
        <div className="bg-[#1e2330] px-4 py-2.5 flex items-center gap-2.5">
          <span className="w-3 h-3 rounded-full bg-[#ff5f57]" />
          <span className="w-3 h-3 rounded-full bg-[#febc2e]" />
          <span className="w-3 h-3 rounded-full bg-[#28c840]" />
          <div className="ml-3 flex-1 bg-[#2d3348] rounded-md px-3 py-1 text-[10px] text-gray-400 font-mono">
            your-institute.app/dashboard/admin
          </div>
        </div>

        {/* Dashboard body */}
        <div className="bg-[#f8fafc] p-3 space-y-3">

          {/* Topbar */}
          <div className="flex items-center justify-between bg-white rounded-xl px-3 py-2 shadow-sm">
            <div className="flex items-center gap-2">
              <div
                className="w-6 h-6 rounded-lg flex items-center justify-center text-white text-[9px] font-bold"
                style={{ background: color }}
              >{instInitial}</div>
              <span className="text-[11px] font-bold text-gray-800">{instName}</span>
            </div>
            <div className="flex items-center gap-2">
              <span
                className="text-[9px] px-2 py-0.5 rounded-full font-semibold text-white"
                style={{ background: color }}
              >owner_admin</span>
              <div
                className="w-6 h-6 rounded-full text-white text-[9px] font-bold flex items-center justify-center"
                style={{ background: color }}
              >PC</div>
            </div>
          </div>

          {/* Stat cards */}
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: 'Students',  value: '47',    Icon: GraduationCap, val: '#0369a1' },
              { label: 'Batches',   value: '5',     Icon: School,        val: '#15803d' },
              { label: 'Exams',     value: '13',    Icon: FileText,      val: '#a16207' },
              { label: 'Fees Paid', value: '₹2.4L', Icon: IndianRupee,   val: '#7e22ce' },
            ].map(({ label, value, Icon, val }) => (
              <div key={label} className="bg-white rounded-xl p-2.5 shadow-sm text-center">
                <div className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-gray-100 mb-1.5">
                  <Icon size={14} style={{ color: val }} strokeWidth={2} />
                </div>
                <p className="text-[13px] font-extrabold" style={{ color: val }}>{value}</p>
                <p className="text-[8px] text-gray-400 font-medium">{label}</p>
              </div>
            ))}
          </div>

          {/* Two-column lower section */}
          <div className="grid grid-cols-5 gap-2">

            {/* Attendance bars */}
            <div className="col-span-3 bg-white rounded-xl p-2.5 shadow-sm">
              <p className="text-[9px] font-bold text-gray-700 mb-2 flex items-center gap-1.5">
                <CalendarDays size={10} className="text-gray-500" strokeWidth={2} />
                <span>Attendance This Week</span>
              </p>
              <div className="space-y-1.5">
                {MOCK_BATCHES.map(b => (
                  <div key={b.name} className="flex items-center gap-2">
                    <span className="text-[8px] text-gray-500 w-[78px] truncate shrink-0">{b.name}</span>
                    <div className="flex-1 bg-gray-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="h-2 rounded-full transition-all"
                        style={{ width: `${b.pct}%`, background: color }}
                      />
                    </div>
                    <span className="text-[8px] font-semibold" style={{ color }}>{b.pct}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent activity */}
            <div className="col-span-2 bg-white rounded-xl p-2.5 shadow-sm">
              <p className="text-[9px] font-bold text-gray-700 mb-2">Recent Activity</p>
              <div className="space-y-2">
                {MOCK_ACTIVITY.map(a => (
                  <div key={a.name} className="flex items-start gap-1.5">
                    <div
                      className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[7px] font-bold shrink-0 mt-0.5"
                      style={{ background: a.dot }}
                    >{a.initials}</div>
                    <div className="min-w-0">
                      <p className="text-[8px] font-semibold text-gray-800 leading-tight truncate">{a.name}</p>
                      <p className="text-[7px] text-gray-500 truncate">{a.action}</p>
                      <p className="text-[7px] text-gray-400">{a.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Active batches pill row */}
          <div className="flex flex-wrap gap-1.5 pb-0.5">
            {MOCK_BATCHES.map(b => (
              <span
                key={b.name}
                className="text-[8px] px-2 py-0.5 rounded-full font-medium border"
                style={{ borderColor: `${color}50`, color, background: `${color}12` }}
              >{b.name}</span>
            ))}
            <span className="text-[8px] px-2 py-0.5 rounded-full font-medium border border-gray-200 text-gray-400">
              + 3 more
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── CMS Nav Links ─────────────────────────────────────────────────────────────

const KNOWN_NAV_PAGES = [
  { slug: '/about',   label: 'About'   },
  { slug: '/faq',     label: 'FAQ'     },
  { slug: '/contact', label: 'Contact' },
]

function CmsNavLinks({ color }: { color: string }) {
  const [visibleLinks, setVisibleLinks] = useState<{ slug: string; label: string }[]>([])

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await fetch('/api/public/cms-nav-slugs', { cache: 'no-store' })
        if (!res.ok) return
        const { slugs } = await res.json() as { slugs: string[] }
        const slugSet = new Set(slugs)
        if (!cancelled) {
          setVisibleLinks(KNOWN_NAV_PAGES.filter(p => slugSet.has(p.slug)))
        }
      } catch {
        // silently fail — nav links are optional
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  if (visibleLinks.length === 0) return null

  return (
    <>
      {visibleLinks.map(({ slug, label }) => (
        <Link
          key={slug}
          href={slug}
          className="hidden md:inline-flex px-3 py-1.5 text-sm font-medium text-gray-600 rounded-lg hover:bg-gray-100 hover:text-gray-900 transition"
        >
          {label}
        </Link>
      ))}
    </>
  )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const { config, featureFlags } = useGlobalConfig()
  const [showEnquiryForm, setShowEnquiryForm] = useState(false)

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
  const secondary   = studentAccent(config) // never white on white
  const accent      = accentColor(config, color)

  const heroTitle    = str(config?.landing_hero_title)    ?? name
  const heroSubtitle = str(config?.landing_hero_subtitle) ?? 'From attendance and exams to fees and resources — fully digital, fully in your control.'

  const admissionOpen    = config?.admission_open ?? false
  const admissionFormUrl = str(config?.admission_form_url)
  const canApply         = admissionOpen && (!!admissionFormUrl || config?.show_admission_form !== false)
  const closedMessage    = str(config?.admission_closed_message) ?? 'Admissions are currently closed. Please check back later.'

  const instagramUrl = str(config?.instagram_url)
  const youtubeUrl   = str(config?.youtube_url)
  const facebookUrl  = str(config?.facebook_url)
  const whatsappNum  = str(config?.whatsapp_number)
  const whatsappHref = whatsappNum
    ? `https://wa.me/${whatsappNum.replace(/[^0-9]/g, '')}`
    : null

  const demoHref = email
    ? `mailto:${email}?subject=${encodeURIComponent('Demo Request — ' + name)}&body=${encodeURIComponent('Hi,\n\nI would like to request a demo of your institute management platform.\n\nName:\nInstitute Name:\nPhone:\n')}`
    : phone ? `tel:${phone}` : null

  const testimonials: Testimonial[] = Array.isArray(config?.testimonials_json)
    ? (config.testimonials_json as Testimonial[]).filter(t => t?.name && t?.text)
    : []
  const customCards: FeatureCard[] = Array.isArray(config?.landing_features_json)
    ? (config.landing_features_json as FeatureCard[]).filter(c => c?.title?.trim())
    : []

  const showAttendance    = featureFlags.attendance
  const showExams         = featureFlags.exams
  const showFees          = featureFlags.fees
  const showTimetable     = featureFlags.timetable
  const showResources     = featureFlags.resources
  const showAnnouncements = featureFlags.announcements

  const ALL_FEATURES = [
    { show: showAttendance,    Icon: ClipboardList,        title: 'Attendance Tracking',   benefit: 'Never chase attendance sheets again',          desc: 'Mark daily attendance batch-wise. Students see their own record in real time.' },
    { show: showExams,         Icon: FileText,             title: 'Exams & Results',        benefit: 'From marks entry to student report in seconds', desc: 'Create multi-subject exams, enter marks, upload via CSV. Students view performance charts.' },
    { show: showFees,          Icon: IndianRupee,          title: 'Fee Management',         benefit: "Know exactly who has paid and who hasn't",      desc: 'Track installments, due dates, and payment status for every student.' },
    { show: showTimetable,     Icon: CalendarDays,         title: 'Timetable',              benefit: 'One schedule, always up to date for everyone',  desc: 'Publish weekly schedules per batch. Always visible to students and staff.' },
    { show: showResources,     Icon: FolderOpen,           title: 'Study Resources',        benefit: 'All notes and PDFs in one organised place',     desc: 'Upload PDFs, notes, and study material. Students download anytime.' },
    { show: showAnnouncements, Icon: Megaphone,            title: 'Announcements',          benefit: 'Reach every student instantly',                 desc: 'Post notices and updates instantly. Every student sees them on their dashboard.' },
    { show: true,              Icon: MessageSquareWarning, title: 'Grievance Management',   benefit: 'Students raise concerns, admins resolve them',  desc: 'A structured channel for student complaints and queries. No more missed messages.' },
  ]
  const visibleFeatures = ALL_FEATURES.filter(f => f.show)
  const featuredCard    = visibleFeatures[0] ?? null
  const gridCards       = visibleFeatures.slice(1)
  const enabledModules  = visibleFeatures.length
  const hasSocials      = instagramUrl || youtubeUrl || facebookUrl || whatsappHref
  const hasContact      = phone || email || website

  function handleApplyClick() {
    if (admissionFormUrl) {
      window.open(admissionFormUrl, '_blank', 'noopener,noreferrer')
    } else {
      setShowEnquiryForm(true)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-white page-bg page-fade-in">

      {/* Built-in enquiry form modal */}
      {showEnquiryForm && (
        <AdmissionEnquiryForm onClose={() => setShowEnquiryForm(false)} />
      )}

      {/* ─── NAVBAR ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-white border-b border-gray-100">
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

          <CmsNavLinks color={color} />

          <div className="flex items-center gap-2">
            {admissionOpen && (
              <>
                <span
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
                  style={{ background: `${secondary}20`, color: secondary }}
                >
                  <span className="h-1.5 w-1.5 rounded-full inline-block" style={{ background: secondary }} />
                  Admissions Open
                </span>
                {canApply && (
                  <button
                    onClick={handleApplyClick}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg btn-lift"
                    style={{ background: secondary, color: textOn(secondary) }}
                  >
                    Apply Now
                  </button>
                )}
              </>
            )}
            {demoHref && (
              <a
                data-section="demo"
                href={demoHref}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border-2 btn-lift"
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

      {/* ─── HERO ── two-col on lg+, stacked on mobile ────────── */}
      <section
        className="relative overflow-hidden py-16 sm:py-20 lg:py-0"
        style={{ background: `linear-gradient(135deg, ${color}f2 0%, ${color}99 50%, ${color}cc 100%)` }}
      >
        <div
          className="absolute inset-0 opacity-[0.07] pointer-events-none"
          style={{
            backgroundImage: `linear-gradient(${color}80 1px, transparent 1px), linear-gradient(90deg, ${color}80 1px, transparent 1px)`,
            backgroundSize: '40px 40px',
          }}
        />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:grid lg:grid-cols-2 lg:gap-12 lg:items-center lg:min-h-[560px]">

          <div className="text-white py-16 lg:py-20 text-center lg:text-left">
            {logoUrl && (
              <img src={logoUrl} alt={name} className="h-16 w-auto object-contain mx-auto lg:mx-0 mb-6 drop-shadow" />
            )}

            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white/15 border border-white/25 rounded-full text-xs font-semibold mb-5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 inline-block" />
              Complete Institute Management Platform
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold leading-tight tracking-tight">
              {heroTitle}
            </h1>
            <p className="mt-4 text-lg text-white/80 max-w-lg mx-auto lg:mx-0">
              {heroSubtitle}
            </p>

            {config && !admissionOpen && (
              <p className="mt-5 inline-block px-4 py-2 bg-white/15 border border-white/30 rounded-2xl text-sm font-medium whitespace-pre-line">
                {closedMessage}
              </p>
            )}
            {admissionOpen && (
              <div className="mt-5 inline-flex items-center gap-3 px-4 py-2 bg-white/15 border border-white/30 rounded-full text-sm font-medium">
                <span className="h-2 w-2 rounded-full bg-emerald-400 inline-block" />
                Admissions Open
                {canApply && (
                  <button
                    onClick={handleApplyClick}
                    className="underline font-semibold hover:text-white/70 transition bg-transparent border-0 p-0 cursor-pointer"
                  >
                    Apply Now →
                  </button>
                )}
              </div>
            )}

            <div className="mt-10 flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
              <Link
                href="/portal?tab=admin"
                className="px-8 py-3.5 bg-white/20 hover:bg-white/30 border border-white/40 text-white font-semibold rounded-xl text-sm btn-lift"
              >
                Admin Portal →
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap gap-2 justify-center lg:justify-start">
              {[
                showAttendance && 'Attendance', showExams && 'Exams & Marks', showFees && 'Fee Tracking',
                showTimetable && 'Timetable', showResources && 'Study Resources',
              ].filter((chip): chip is string => !!chip).map(chip => (
                <span key={chip} className="text-xs px-3 py-1 bg-white/15 border border-white/20 rounded-full font-medium">
                  ✓ {chip}
                </span>
              ))}
            </div>
          </div>

          <div data-section="mock" className="hidden lg:flex items-center justify-end pr-0 py-10">
            <DashboardMock
              color={color}
              instName={name}
              instInitial={name.charAt(0).toUpperCase()}
            />
          </div>
        </div>
      </section>

      {/* ─── ABOUT ─────────────────────────────────────────── */}
      {aboutText && (
        <section id="about" data-section="about" className="py-16 sm:py-20 bg-white page-section">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4">About {name}</h2>
            <p className="text-gray-600 leading-relaxed whitespace-pre-line">{aboutText}</p>
          </div>
        </section>
      )}

      {/* ─── STATS BAR ─────────────────────────────────────── */}
      {enabledModules > 0 && (
        <div data-section="stats" className="bg-white border-b border-gray-100">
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

      {/* ─── FEATURES ──────────────────────────────────────── */}
      {(customCards.length > 0 || visibleFeatures.length > 0) && (
        <section data-section="features" className="py-16 sm:py-20 bg-gray-50 page-section">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="text-center mb-12">
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
                Run your entire institute from one screen
              </h2>
              <p className="mt-2 text-gray-500 text-base">
                Built specifically for coaching centres. No bloat. No missing pieces.
              </p>
            </div>
            {customCards.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {customCards.map((card, i) => (
                  <div key={i} className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
                    {card.icon?.trim() && (
                      <div className="h-11 w-11 rounded-xl flex items-center justify-center mb-4 text-xl" style={{ background: `${accent}18` }}>{card.icon}</div>
                    )}
                    <h3 className="font-semibold text-gray-900 mb-1.5 leading-snug">{card.title}</h3>
                    {card.description && <p className="text-sm text-gray-500 leading-relaxed whitespace-pre-line">{card.description}</p>}
                  </div>
                ))}
              </div>
            )}
            {customCards.length === 0 && featuredCard && (() => {
              const { Icon, title, benefit, desc } = featuredCard
              return (
                <div className="mb-5 bg-white rounded-2xl border border-gray-100 p-8 shadow-sm flex flex-col sm:flex-row items-start gap-6">
                  <div
                    className="h-14 w-14 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: `${accent}18` }}
                  >
                    <Icon size={26} style={{ color: accent }} strokeWidth={1.75} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color }}>{title}</p>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">{benefit}</h3>
                    <p className="text-gray-500 leading-relaxed">{desc}</p>
                  </div>
                </div>
              )
            })()}
            {customCards.length === 0 && gridCards.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {gridCards.map(({ Icon, title, benefit, desc }) => (
                  <div key={title} className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition">
                    <div className="h-11 w-11 rounded-xl flex items-center justify-center mb-4" style={{ background: `${accent}18` }}>
                      <Icon size={22} style={{ color: accent }} strokeWidth={1.75} />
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

      {/* ─── HOW IT WORKS ──────────────────────────────────── */}
      <section data-section="how" className="py-16 sm:py-20 bg-white page-section">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
              Up and running in minutes
            </h2>
            <p className="mt-2 text-gray-500">
              No technical knowledge needed. We set it up, you manage it.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              { step: '01', title: 'Add your institute details', desc: 'Enter your name, logo, and batch structure. Takes under 5 minutes.' },
              { step: '02', title: 'Import or add students',     desc: 'Upload a CSV or add students manually. Each gets a login automatically.' },
              { step: '03', title: 'Go live',                    desc: 'Share the portal link. Students log in and see their data in real time.' },
            ].map(({ step, title, desc }) => (
              <div key={step} className="relative pl-14">
                <div
                  className="absolute left-0 top-0 w-10 h-10 rounded-xl flex items-center justify-center text-white text-sm font-bold"
                  style={{ background: color }}
                >
                  {step}
                </div>
                <h3 className="font-semibold text-gray-900 mb-1.5">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── TESTIMONIALS ──────────────────────────────────── */}
      {testimonials.length > 0 && (
        <section data-section="testimonials" className="py-16 sm:py-20 bg-gray-50 page-section">
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <div className="text-center mb-10">
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">What people say about us</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {testimonials.map((t, i) => (
                <div key={i} className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
                  {!!t.rating && (
                    <div className="flex gap-0.5 mb-3">
                      {Array.from({ length: 5 }).map((_, j) => (
                        <Star
                          key={j}
                          size={14}
                          strokeWidth={0}
                          fill={j < t.rating! ? accent : '#e5e7eb'}
                        />
                      ))}
                    </div>
                  )}
                  <p className="text-gray-600 text-sm leading-relaxed mb-4">&ldquo;{t.text}&rdquo;</p>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">{t.name}</p>
                    {t.role && <p className="text-xs text-gray-400">{t.role}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ─── DEMO CTA ──────────────────────────────────────── */}
      {demoHref && (
        <section
          data-section="demo"
          className="py-16 sm:py-20"
          style={{ background: `linear-gradient(135deg, ${color}f0 0%, ${color}b0 100%)` }}
        >
          <div className="max-w-2xl mx-auto px-4 sm:px-6 text-center text-white">
            <BadgeCheck size={40} className="mx-auto mb-4 opacity-90" strokeWidth={1.5} />
            <h2 className="text-2xl sm:text-3xl font-bold mb-3">Ready to digitise your institute?</h2>
            <p className="text-white/75 mb-8">
              Get a personalised demo. We&apos;ll show you exactly how this works for your institute.
            </p>
            <a
              href={demoHref}
              className="inline-flex items-center gap-2 px-8 py-3.5 bg-white font-semibold rounded-xl text-sm shadow-md btn-lift"
              style={{ color }}
            >
              <CalendarCheck size={16} strokeWidth={2} />
              Book a Free Demo
            </a>
          </div>
        </section>
      )}

      {/* ─── FOOTER ────────────────────────────────────────── */}
      <footer className="bg-gray-900 text-gray-400 py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">

            <div>
              <div className="flex items-center gap-2.5 mb-2">
                {logoUrl ? (
                  <img src={logoUrl} alt={name} className="h-7 w-auto object-contain brightness-0 invert opacity-70" />
                ) : (
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold"
                    style={{ background: color }}
                  >
                    {name.charAt(0)}
                  </div>
                )}
                <span className="text-white font-semibold">{name}</span>
              </div>
              {footerText && <p className="text-sm">{footerText}</p>}
              {hasContact && (
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {phone && (
                    <a href={`tel:${phone}`} className="flex items-center gap-1.5 hover:text-white transition">
                      <Phone size={13} strokeWidth={1.75} /> {phone}
                    </a>
                  )}
                  {email && (
                    <a href={`mailto:${email}`} className="flex items-center gap-1.5 hover:text-white transition">
                      <Mail size={13} strokeWidth={1.75} /> {email}
                    </a>
                  )}
                  {website && (
                    <a href={website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-white transition">
                      <Globe size={13} strokeWidth={1.75} /> {website}
                    </a>
                  )}
                </div>
              )}
              {address && <p className="mt-1 text-xs text-gray-500">{address}</p>}
            </div>

            {hasSocials && (
              <div className="flex items-center gap-3">
                {instagramUrl && (
                  <a href={instagramUrl} target="_blank" rel="noopener noreferrer"
                    className="w-9 h-9 rounded-lg bg-gray-800 hover:bg-gray-700 flex items-center justify-center transition">
                    <Instagram size={16} strokeWidth={1.75} />
                  </a>
                )}
                {youtubeUrl && (
                  <a href={youtubeUrl} target="_blank" rel="noopener noreferrer"
                    className="w-9 h-9 rounded-lg bg-gray-800 hover:bg-gray-700 flex items-center justify-center transition">
                    <Youtube size={16} strokeWidth={1.75} />
                  </a>
                )}
                {facebookUrl && (
                  <a href={facebookUrl} target="_blank" rel="noopener noreferrer"
                    className="w-9 h-9 rounded-lg bg-gray-800 hover:bg-gray-700 flex items-center justify-center transition">
                    <Facebook size={16} strokeWidth={1.75} />
                  </a>
                )}
                {whatsappHref && (
                  <a href={whatsappHref} target="_blank" rel="noopener noreferrer"
                    className="w-9 h-9 rounded-lg bg-gray-800 hover:bg-gray-700 flex items-center justify-center transition">
                    <MessageCircle size={16} strokeWidth={1.75} />
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="mt-8 pt-6 border-t border-gray-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-gray-600">
            <p>© {new Date().getFullYear()} {name}. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <Link href="/portal?tab=student" className="hover:text-gray-400 transition">Student Portal</Link>
              <Link href="/portal?tab=admin"   className="hover:text-gray-400 transition">Admin Login</Link>
            </div>
          </div>
        </div>
      </footer>

      {/* ─── STICKY MOBILE BAR ─────────────────────────────── */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 px-4 py-2.5 flex gap-2">
        <Link
          href="/portal?tab=student"
          className="flex-1 py-2.5 text-sm font-semibold text-center rounded-lg border-2 transition"
          style={{ borderColor: color, color }}
        >
          Student Login
        </Link>
        {canApply ? (
          <button
            onClick={handleApplyClick}
            className="flex-1 py-2.5 text-sm font-semibold text-center rounded-lg transition hover:opacity-90"
            style={{ background: secondary, color: textOn(secondary) }}
          >
            Apply Now
          </button>
        ) : (
          <Link
            href="/portal?tab=admin"
            className="flex-1 py-2.5 text-sm font-semibold text-center text-white rounded-lg transition hover:opacity-90"
            style={{ background: color }}
          >
            Admin Login
          </Link>
        )}
      </div>
    </div>
  )
}
