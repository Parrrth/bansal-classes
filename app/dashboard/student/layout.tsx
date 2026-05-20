'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { StudentProvider, useStudent } from '@/context/StudentContext'
import AnnouncementBanner from '@/components/AnnouncementBanner'

const ALL_NAV_ITEMS = [
  { href: '/dashboard/student',               label: 'Home',            icon: '🏠',  key: 'home',          featureKey: null },
  { href: '/dashboard/student/attendance',    label: 'Attendance',      icon: '📅',  key: 'attendance',    featureKey: 'feature_attendance' },
  { href: '/dashboard/student/exams',         label: 'Exams',           icon: '📝',  key: 'exams',         featureKey: 'feature_exams' },
  { href: '/dashboard/student/fees',          label: 'Fees',            icon: '💳',  key: 'fees',          featureKey: 'feature_fees' },
  { href: '/dashboard/student/timetable',     label: 'Timetable',       icon: '🗓️', key: 'timetable',     featureKey: 'feature_timetable' },
  { href: '/dashboard/student/resources',     label: 'Resources',       icon: '📚',  key: 'resources',     featureKey: 'feature_resources' },
  { href: '/dashboard/student/announcements', label: 'Announcements',   icon: '📢',  key: 'announcements', featureKey: 'feature_announcements' },
  { href: '/dashboard/student/grievances',    label: 'Grievances',      icon: '📩',  key: 'grievances',    featureKey: null },
  { href: '/dashboard/student/profile',       label: 'My Profile',      icon: '👤',  key: 'profile',       featureKey: null },
  { href: '/dashboard/student/change-password', label: 'Change Password', icon: '🔒', key: 'password',    featureKey: null },
]

const BOTTOM_TABS = [
  { href: '/dashboard/student',            icon: '🏠', label: 'Home' },
  { href: '/dashboard/student/attendance', icon: '📅', label: 'Attend.' },
  { href: '/dashboard/student/exams',      icon: '📝', label: 'Exams' },
  { href: '/dashboard/student/fees',       icon: '💳', label: 'Fees' },
]

function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

function LayoutInner({ children }: { children: React.ReactNode }) {
  const student  = useStudent()
  const { config } = useGlobalConfig()
  const accent   = config?.secondary_color ?? '#059669'
  const pathname = usePathname()
  const router   = useRouter()
  const [open, setOpen] = useState(false)
  const [noticeDismissed, setNoticeDismissed] = useState(false)

  // Auth guard — redirect unauthenticated users to the portal student tab
  // (never to /login/student which is a permanentRedirect shell)
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) router.replace('/portal?tab=student')
    })
  }, [])

  // Force change password
  useEffect(() => {
    if (student?.must_change_password && pathname !== '/dashboard/student/change-password') {
      router.replace('/dashboard/student/change-password')
    }
  }, [student, pathname])

  // Suspended — force logout immediately on any page load
  useEffect(() => {
    if (student?.account_status === 'SUSPENDED') {
      createClient().auth.signOut().then(() =>
        router.replace('/portal?tab=student&error=suspended')
      )
    }
  }, [student])

  // Filter nav items based on feature flags
  const navItems = ALL_NAV_ITEMS.filter(item => {
    if (!item.featureKey) return true
    const flag = config?.[item.featureKey as keyof typeof config]
    return flag !== false
  })

  function isActive(href: string) {
    return href === '/dashboard/student' ? pathname === href : pathname.startsWith(href)
  }

  async function handleSignOut() {
    await createClient().auth.signOut()
    router.replace('/portal?tab=student')
  }

  const portalNotice = config?.student_portal_notice as string | null | undefined

  return (
    <div className="min-h-screen bg-gray-50 flex">

      {/* Mobile overlay */}
      {open && <div className="fixed inset-0 bg-black/40 z-30 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Sidebar */}
      <aside className={`fixed top-0 left-0 h-full w-64 bg-white border-r border-gray-200 z-40 flex flex-col transition-transform duration-200 ${
        open ? 'translate-x-0' : '-translate-x-full'
      } lg:translate-x-0 lg:static lg:h-auto`}>

        {/* Logo */}
        <div className="px-5 py-5 border-b border-gray-100 flex items-center gap-3">
          {config?.logo_url
            ? <img src={config.logo_url} alt="" className="h-8 w-auto object-contain" />
            : <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-sm font-bold" style={{ backgroundColor: accent }}>
                {(config?.name ?? 'B')[0]}
              </div>
          }
          <div className="min-w-0">
            <p className="text-sm font-bold text-gray-900 truncate">{config?.name ?? 'Student Portal'}</p>
            <p className="text-xs text-gray-400">Student Portal</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-0.5">
          {navItems.map(item => {
            const active = isActive(item.href)
            return (
              <Link key={item.href} href={item.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition font-medium ${
                  active ? 'text-white' : 'text-gray-600 hover:bg-gray-100'
                }`}
                style={active ? { backgroundColor: accent } : {}}>
                <span className="text-base">{item.icon}</span>
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* Student Footer */}
        <div className="px-4 py-4 border-t border-gray-100">
          <Link href="/dashboard/student/profile" onClick={() => setOpen(false)}
            className="flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50 transition">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-xs font-bold flex-shrink-0 overflow-hidden"
                 style={{ backgroundColor: accent }}>
              {student?.profile_image_url
                ? <img src={student.profile_image_url} alt="" className="w-full h-full object-cover" />
                : student ? getInitials(student.name) : '…'
              }
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">{student?.name ?? 'Loading…'}</p>
              <p className="text-xs text-gray-400 truncate">{student?.batch_name ?? ''}</p>
            </div>
          </Link>
          <button onClick={handleSignOut}
            className="w-full mt-2 text-xs text-gray-500 hover:text-red-500 py-1.5 rounded-lg hover:bg-red-50 transition font-medium">
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile topbar */}
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
          <button onClick={() => setOpen(true)} className="p-1.5 rounded-lg hover:bg-gray-100 transition">
            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <p className="text-sm font-semibold text-gray-900">{config?.name ?? 'Student Portal'}</p>
          <Link href="/dashboard/student/profile" className="w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs font-bold overflow-hidden"
            style={{ backgroundColor: accent }}>
            {student ? getInitials(student.name) : '…'}
          </Link>
        </header>

        {/* Admin portal notice banner */}
        {portalNotice && !noticeDismissed && (
          <div className="mx-4 mt-4 lg:mx-6 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
            <span className="text-lg flex-shrink-0">📌</span>
            <p className="text-sm text-amber-800 flex-1 font-medium">{portalNotice}</p>
            <button onClick={() => setNoticeDismissed(true)}
              className="text-amber-600 hover:text-amber-800 flex-shrink-0 text-lg leading-none">
              ×
            </button>
          </div>
        )}

        {/* ─── URGENT ANNOUNCEMENT BANNER (students context) ──── */}
        <AnnouncementBanner context="students" className="mx-4 mt-4 lg:mx-6" />

        <main className="flex-1 p-4 lg:p-6 pb-20 lg:pb-6">
          {children}
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-200 flex">
        {BOTTOM_TABS.map(tab => {
          const active = isActive(tab.href)
          return (
            <Link key={tab.href} href={tab.href}
              className={`flex-1 flex flex-col items-center justify-center py-2 text-xs font-medium transition ${
                active ? 'text-white' : 'text-gray-500'
              }`}
              style={active ? { backgroundColor: accent } : {}}>
              <span className="text-lg">{tab.icon}</span>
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
