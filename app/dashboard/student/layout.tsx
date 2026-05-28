'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { StudentProvider, useStudentContext } from '@/context/StudentContext'
import AnnouncementBanner from '@/components/AnnouncementBanner'
import {
  LayoutDashboard,
  CalendarCheck,
  FileText,
  CreditCard,
  CalendarDays,
  BookOpen,
  Bell,
  MessageSquare,
  User,
  Lock,
  Menu,
  LogOut,
  Pin,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react'

const ALL_NAV_ITEMS = [
  { href: '/dashboard/student',                label: 'Home',           Icon: LayoutDashboard, key: 'home',          featureKey: null },
  { href: '/dashboard/student/attendance',     label: 'Attendance',     Icon: CalendarCheck,   key: 'attendance',    featureKey: 'feature_attendance' },
  { href: '/dashboard/student/exams',          label: 'Exams',          Icon: FileText,        key: 'exams',         featureKey: 'feature_exams' },
  { href: '/dashboard/student/fees',           label: 'Fees',           Icon: CreditCard,      key: 'fees',          featureKey: 'feature_fees' },
  { href: '/dashboard/student/timetable',      label: 'Timetable',      Icon: CalendarDays,    key: 'timetable',     featureKey: 'feature_timetable' },
  { href: '/dashboard/student/resources',      label: 'Resources',      Icon: BookOpen,        key: 'resources',     featureKey: 'feature_resources' },
  { href: '/dashboard/student/announcements',  label: 'Announcements',  Icon: Bell,            key: 'announcements', featureKey: 'feature_announcements' },
  { href: '/dashboard/student/grievances',     label: 'Grievances',     Icon: MessageSquare,   key: 'grievances',    featureKey: null },
  { href: '/dashboard/student/profile',        label: 'My Profile',     Icon: User,            key: 'profile',       featureKey: null },
  { href: '/dashboard/student/change-password',label: 'Change Password',Icon: Lock,            key: 'password',      featureKey: null },
]

const BOTTOM_TABS = [
  { href: '/dashboard/student',            Icon: LayoutDashboard, label: 'Home' },
  { href: '/dashboard/student/attendance', Icon: CalendarCheck,   label: 'Attend.' },
  { href: '/dashboard/student/exams',      Icon: FileText,        label: 'Exams' },
  { href: '/dashboard/student/fees',       Icon: CreditCard,      label: 'Fees' },
]

function getInitials(name: string | null | undefined) {
  if (!name) return '…'
  return name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

function BlockedAccountScreen({
  reason,
  accent,
  onSignOut,
}: {
  reason: string
  accent: string
  onSignOut: () => void
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] px-4">
      <div className="bg-white rounded-2xl border border-gray-200 p-8 max-w-sm w-full text-center shadow-sm space-y-4">
        <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto">
          <AlertTriangle className="text-red-500" size={24} />
        </div>
        <div>
          <h2 className="text-base font-semibold text-gray-900 mb-1">Access Restricted</h2>
          <p className="text-sm text-gray-500 leading-relaxed">
            Your account is currently not allowed to use the student portal.
            <br />
            <span className="font-semibold text-gray-700">Reason:</span> {reason}
          </p>
        </div>
        <div className="flex flex-col gap-2 pt-1">
          <button
            onClick={onSignOut}
            className="w-full px-4 py-2.5 text-sm font-semibold text-white rounded-xl transition-opacity hover:opacity-90"
            style={{ backgroundColor: accent }}
          >
            Sign out
          </button>
          <p className="text-[11px] text-gray-400">
            Please contact your institute for clarification or reactivation.
          </p>
        </div>
      </div>
    </div>
  )
}

function LayoutInner({ children }: { children: React.ReactNode }) {
  const { student, loaded, error } = useStudentContext()
  const { config } = useGlobalConfig()
  const accent = config?.secondary_color ?? '#059669'
  const pathname = usePathname()
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [noticeDismissed, setNoticeDismissed] = useState(false)

  // Guard: redirect to portal if there is no session at all
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({  { session } }) => {
      if (!session) router.replace('/portal?tab=student')
    })
  }, [router])

  // Force password change if flag is set
  useEffect(() => {
    if (!student) return
    if (student.must_change_password && pathname !== '/dashboard/student/change-password') {
      router.replace('/dashboard/student/change-password')
    }
  }, [student, pathname, router])

  // Block SUSPENDED or explicitly disabled login
  useEffect(() => {
    if (!student) return
    if (student.account_status === 'SUSPENDED' || !student.is_login_enabled) {
      createClient()
        .auth
        .signOut()
        .finally(() => {
          const reason =
            student.account_status === 'SUSPENDED'
              ? 'Your account has been suspended.'
              : 'Login is currently disabled for your profile.'
          const params = new URLSearchParams({
            tab: 'student',
            error: reason,
          })
          router.replace(`/portal?${params.toString()}`)
        })
    }
  }, [student, router])

  const navItems = ALL_NAV_ITEMS.filter((item) => {
    if (!item.featureKey) return true
    const flag = (config as any)?.[item.featureKey]
    return flag !== false
  })

  const isActive = (href: string) => {
    if (href === '/dashboard/student') return pathname === href
    return pathname.startsWith(href)
  }

  const handleSignOut = async () => {
    try {
      const supabase = createClient()
      await supabase.auth.signOut()
      // also clear server cookies, but don't block UX
      fetch('/api/auth/signout', { method: 'POST' }).catch(() => {})
    } catch (_) {
      // ignore
    } finally {
      window.location.href = '/portal?tab=student'
    }
  }

  // Initial loading skeleton
  if (!loaded && !student && !error) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div
            className="w-10 h-10 rounded-full border-2 border-t-transparent animate-spin"
            style={{ borderColor: accent, borderTopColor: 'transparent' }}
          />
          <p className="text-sm text-gray-400">Loading your profile…</p>
        </div>
      </div>
    )
  }

  // Hard technical failure
  if (loaded && error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] px-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-8 max-w-sm w-full text-center shadow-sm space-y-4">
          <div className="w-14 h-14 bg-amber-50 rounded-full flex items-center justify-center mx-auto">
            <AlertTriangle className="text-amber-500" size={24} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-gray-900 mb-1">Something went wrong</h2>
            <p className="text-sm text-gray-500 leading-relaxed">
              We couldn’t load your student profile due to a technical issue.
              Please try again. If the problem continues, contact your institute.
            </p>
            <p className="mt-2 text-[11px] text-gray-400 break-all">
              <span className="font-semibold">Error:</span> {error}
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

  // No student row — clean, friendly “not mapped” screen
  if (loaded && !student && !error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] px-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-8 max-w-sm w-full text-center shadow-sm space-y-4">
          <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto">
            <span className="text-2xl">⚠️</span>
          </div>
          <div>
            <h2 className="text-base font-semibold text-gray-900 mb-1">Profile Not Found</h2>
            <p className="text-sm text-gray-500 leading-relaxed">
              Your login is active, but we couldn’t find a student profile linked to this account.
              This usually means your record has not been mapped yet.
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
            <p className="text-[11px] text-gray-400">
              If this keeps happening, share your login email with the admin to link it to your profile.
            </p>
          </div>
        </div>
      </div>
    )
  }

  // By here, we have a valid student row
  const s = student!

  return (
    <div className="min-h-screen bg-[#f8fafc] flex">
      {/* Overlay for mobile sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-30 lg:hidden backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 h-full w-60 bg-white border-r border-gray-200/80 z-40 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 lg:static lg:h-auto`}
      >
        {/* Logo / brand */}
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
            <p className="text-sm font-semibold text-gray-900 truncate leading-tight">
              {config?.name ?? 'Student Portal'}
            </p>
            <p className="text-[10px] text-gray-400 leading-tight">Student Portal</p>
          </div>
        </div>

        {/* Nav items */}
        <nav className="flex-1 px-3 py-3 overflow-y-auto space-y-0.5">
          {navItems.map((item) => {
            const active = isActive(item.href)
            const { Icon } = item
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-all ${
                  active ? 'text-white' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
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
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-gray-50 transition"
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0 overflow-hidden"
              style={{ backgroundColor: accent }}
            >
              {s.profile_image_url ? (
                <img src={s.profile_image_url} alt="" className="w-full h-full object-cover" />
              ) : (
                getInitials(s.name)
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate leading-tight">
                {s.name ?? 'Student'}
              </p>
              <p className="text-[10px] text-gray-400 truncate">{s.batch_name ?? ''}</p>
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

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile topbar */}
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-gray-200/80 px-4 h-14 flex items-center justify-between flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-1.5 rounded-lg hover:bg-gray-100 transition"
            aria-label="Open menu"
          >
            <Menu size={20} className="text-gray-600" strokeWidth={1.75} />
          </button>
          <p className="text-sm font-semibold text-gray-900">
            {config?.name ?? 'Student Portal'}
          </p>
          <Link
            href="/dashboard/student/profile"
            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold overflow-hidden"
            style={{ backgroundColor: accent }}
          >
            {getInitials(s.name)}
          </Link>
        </header>

        {/* Optional notice */}
        {config?.student_portal_notice && !noticeDismissed && (
          <div className="mx-4 mt-4 lg:mx-6 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
            <Pin size={15} className="text-amber-500 flex-shrink-0 mt-0.5" strokeWidth={1.75} />
            <p className="text-sm text-amber-800 flex-1 font-medium">
              {config.student_portal_notice}
            </p>
            <button
              onClick={() => setNoticeDismissed(true)}
              className="text-amber-500 hover:text-amber-700 flex-shrink-0 leading-none font-medium text-lg"
              aria-label="Dismiss notice"
            >
              ×
            </button>
          </div>
        )}

        <AnnouncementBanner context="students" className="mx-4 mt-4 lg:mx-6" />

        <main className="flex-1 p-4 lg:p-6 pb-20 lg:pb-6">{children}</main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-200 flex">
        {BOTTOM_TABS.map((tab) => {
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
