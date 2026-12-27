'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { studentAccent } from '@/lib/studentAccent'
import { StudentProvider, useStudentContext } from '@/context/StudentContext'
import FeatureGate from '@/components/FeatureGate'
import Ticker from '@/components/Ticker'
import { accentColor, textOn } from '@/lib/colors'
import { featureForPath, isFeatureOn } from '@/lib/features'
import AnnouncementBanner from '@/components/AnnouncementBanner'
import {
  LayoutDashboard, CalendarCheck, FileText, CreditCard,
  CalendarDays, BookOpen, Bell, MessageSquare, User, Lock,
  Menu, LogOut, Pin, ChevronRight,
} from 'lucide-react'

const ALL_NAV_ITEMS = [
  { href: '/dashboard/student',               label: 'Home',            Icon: LayoutDashboard, key: 'home' },
  { href: '/dashboard/student/attendance',    label: 'Attendance',      Icon: CalendarCheck,   key: 'attendance' },
  { href: '/dashboard/student/exams',         label: 'Exams',           Icon: FileText,        key: 'exams' },
  { href: '/dashboard/student/fees',          label: 'Fees',            Icon: CreditCard,      key: 'fees' },
  { href: '/dashboard/student/timetable',     label: 'Timetable',       Icon: CalendarDays,    key: 'timetable' },
  { href: '/dashboard/student/resources',     label: 'Resources',       Icon: BookOpen,        key: 'resources' },
  { href: '/dashboard/student/announcements', label: 'Announcements',   Icon: Bell,            key: 'announcements' },
  { href: '/dashboard/student/grievances',    label: 'Grievances',      Icon: MessageSquare,   key: 'grievances' },
  { href: '/dashboard/student/profile',       label: 'My Profile',      Icon: User,            key: 'profile' },
  { href: '/dashboard/student/change-password', label: 'Change Password', Icon: Lock,           key: 'password' },
]

const BOTTOM_TABS = [
  { href: '/dashboard/student',            Icon: LayoutDashboard, label: 'Home' },
  { href: '/dashboard/student/attendance', Icon: CalendarCheck,   label: 'Attend.' },
  { href: '/dashboard/student/exams',      Icon: FileText,        label: 'Exams' },
  { href: '/dashboard/student/fees',       Icon: CreditCard,      label: 'Fees' },
]

function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

function LayoutInner({ children }: { children: React.ReactNode }) {
  const { student, loaded } = useStudentContext()
  const { config, loading: configLoading } = useGlobalConfig()
  const accent   = studentAccent(config)
  const pathname = usePathname()
  const router   = useRouter()
  const [open, setOpen] = useState(false)
  const [noticeDismissed, setNoticeDismissed] = useState(false)

  // ---------------------------------------------------------------
  // Auth guard: use getUser() (server-verified) not getSession()
  // getSession() reads only the local cookie and can return null
  // during a race on first load, causing a spurious redirect loop.
  // ---------------------------------------------------------------
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) router.replace('/portal?tab=student')
    })
  }, [router])

  // Force password change — only after context has resolved
  useEffect(() => {
    if (!loaded) return
    if (student?.must_change_password && pathname !== '/dashboard/student/change-password') {
      router.replace('/dashboard/student/change-password')
    }
  }, [loaded, student, pathname, router])

  // Handle suspended account — only after context has resolved
  useEffect(() => {
    if (!loaded) return
    if (student?.account_status === 'SUSPENDED') {
      createClient().auth.signOut().then(() =>
        router.replace('/portal?tab=student&error=suspended')
      )
    }
  }, [loaded, student, router])

  // Maintenance switched on while a student is already inside
  useEffect(() => {
    if (!configLoading && config?.maintenance_mode) window.location.href = '/maintenance'
  }, [configLoading, config?.maintenance_mode])

  const isOn = ({ href }: { href: string }) => {
    const feature = featureForPath(href)
    return !feature || isFeatureOn(config, feature)
  }
  const navItems = ALL_NAV_ITEMS.filter(isOn)
  const ticker = config?.marquee_enabled ? config.marquee_text?.trim() : ''
  const tickerColor = accentColor(config, accent)

  function isActive(href: string) {
    return href === '/dashboard/student' ? pathname === href : pathname.startsWith(href)
  }

  async function handleSignOut() {
    try {
      const supabase = createClient()
      await supabase.auth.signOut()
      fetch('/api/auth/signout', { method: 'POST' }).catch(() => {})
    } catch {}
    window.location.href = '/portal?tab=student'
  }

  const portalNotice = config?.student_portal_notice as string | null | undefined

  // Still fetching profile
  if (!loaded) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: accent, borderTopColor: 'transparent' }} />
          <p className="text-sm text-gray-400">Loading your profile…</p>
        </div>
      </div>
    )
  }

  // Profile could not be linked to any student record
  if (loaded && !student) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] px-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-8 max-w-sm w-full text-center shadow-sm space-y-4">
          <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto">
            <span className="text-2xl">⚠️</span>
          </div>
          <div>
            <h2 className="text-base font-semibold text-gray-900 mb-1">Profile Not Found</h2>
            <p className="text-sm text-gray-500 leading-relaxed">
              Your student profile could not be loaded. This may be a temporary issue — please try again, or contact your administrator.
            </p>
          </div>
          <div className="flex flex-col gap-2 pt-1">
            <button
              onClick={() => window.location.reload()}
              className="w-full px-4 py-2.5 text-sm font-semibold text-white rounded-xl transition-opacity hover:opacity-90"
              style={{ backgroundColor: accent }}
            >
              Try Again
            </button>
            <button
              onClick={handleSignOut}
              className="w-full px-4 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] page-bg flex">

      {open && <div className="fixed inset-0 bg-black/30 z-30 lg:hidden backdrop-blur-sm" onClick={() => setOpen(false)} />}

      {/* Sidebar */}
      <aside className={`fixed top-0 left-0 h-full w-60 bg-white border-r border-gray-200/80 z-40 flex flex-col transition-transform duration-200 ${
        open ? 'translate-x-0' : '-translate-x-full'
      } lg:translate-x-0 lg:static lg:h-auto`}>

        {/* Logo */}
        <div className="px-5 h-14 border-b border-gray-100 flex items-center gap-3 flex-shrink-0">
          {config?.logo_url ? (
            <img src={config.logo_url} alt="" className="h-7 w-auto object-contain" />
          ) : (
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
              style={{ backgroundColor: accent }}
            >
              {(config?.name ?? 'B')[0]}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900 truncate leading-tight">{config?.name ?? 'Student Portal'}</p>
            <p className="text-[10px] text-gray-400 leading-tight">Student Portal</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-3 overflow-y-auto space-y-0.5">
          {navItems.map(item => {
            const active = isActive(item.href)
            const { Icon } = item
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-all ${
                  active
                    ? 'text-white'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
                style={active ? { backgroundColor: accent } : {}}
              >
                <Icon size={15} strokeWidth={active ? 2.25 : 1.75} />
                <span className="truncate">{item.label}</span>
                {active && <ChevronRight size={12} className="ml-auto opacity-70" />}
              </Link>
            )
          })}
        </nav>

        {/* Student footer */}
        <div className="px-3 py-3 border-t border-gray-100 flex-shrink-0">
          <Link
            href="/dashboard/student/profile"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-gray-50 transition"
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0 overflow-hidden"
              style={{ backgroundColor: accent }}
            >
              {student?.profile_image_url ? (
                <img src={student.profile_image_url} alt="" className="w-full h-full object-cover" />
              ) : student ? getInitials(student.name) : '…'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate leading-tight">{student?.name ?? 'Loading…'}</p>
              <p className="text-[10px] text-gray-400 truncate">{student?.batch_name ?? ''}</p>
            </div>
          </Link>
          <button
            onClick={handleSignOut}
            className="w-full mt-1 flex items-center justify-center gap-1.5 text-xs text-gray-500 hover:text-red-600 py-1.5 rounded-lg hover:bg-red-50 transition font-medium"
          >
            <LogOut size={12} strokeWidth={1.75} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile topbar */}
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-gray-200/80 px-4 h-14 flex items-center justify-between flex-shrink-0">
          <button onClick={() => setOpen(true)} className="p-1.5 rounded-lg hover:bg-gray-100 transition" aria-label="Open menu">
            <Menu size={20} className="text-gray-600" strokeWidth={1.75} />
          </button>
          <p className="text-sm font-semibold text-gray-900">{config?.name ?? 'Student Portal'}</p>
          <Link
            href="/dashboard/student/profile"
            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold overflow-hidden"
            style={{ backgroundColor: accent }}
          >
            {student ? getInitials(student.name) : '…'}
          </Link>
        </header>

        {ticker && <Ticker text={ticker} background={tickerColor} color={textOn(tickerColor)} />}

        {/* Portal notice */}
        {portalNotice && !noticeDismissed && (
          <div className="mx-4 mt-4 lg:mx-6 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
            <Pin size={15} className="text-amber-500 flex-shrink-0 mt-0.5" strokeWidth={1.75} />
            <p className="text-sm text-amber-800 flex-1 font-medium">{portalNotice}</p>
            <button
              onClick={() => setNoticeDismissed(true)}
              className="text-amber-500 hover:text-amber-700 flex-shrink-0 leading-none font-medium text-lg"
              aria-label="Dismiss"
            >×</button>
          </div>
        )}

        <AnnouncementBanner context="students" className="mx-4 mt-4 lg:mx-6" />

        <main className="flex-1 p-4 lg:p-6 pb-20 lg:pb-6">
          <FeatureGate>{children}</FeatureGate>
        </main>
      </div>

      {/* Mobile bottom tabs */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-200 flex">
        {BOTTOM_TABS.filter(isOn).map(tab => {
          const active = isActive(tab.href)
          const { Icon } = tab
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex-1 flex flex-col items-center justify-center py-2.5 text-xs font-medium transition-colors ${
                active ? 'text-white' : 'text-gray-400 hover:text-gray-700'
              }`}
              style={active ? { backgroundColor: accent } : {}}
            >
              <Icon size={18} strokeWidth={active ? 2.25 : 1.75} />
              <span className="text-[10px] mt-0.5">{tab.label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <StudentProvider>
      <LayoutInner>{children}</LayoutInner>
    </StudentProvider>
  )
}
