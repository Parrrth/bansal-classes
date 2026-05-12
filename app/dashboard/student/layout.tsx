// app/dashboard/student/layout.tsx
'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { StudentProvider, useStudent } from '@/context/StudentContext'

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <StudentProvider>
      <StudentLayoutInner>{children}</StudentLayoutInner>
    </StudentProvider>
  )
}

function StudentLayoutInner({ children }: { children: React.ReactNode }) {
  const router   = useRouter()
  const pathname = usePathname()
  const { config } = useGlobalConfig()
  const student  = useStudent()

  const [mobileOpen, setMobileOpen] = useState(false)
  const [ready,      setReady]      = useState(false)

  const instituteName  = config?.name ?? 'Institute'
  const secondaryColor = config?.secondary_color ?? '#059669'

  const NAV = [
    { href: '/dashboard/student',                 label: 'Home',       icon: '\uD83C\uDFE0', show: true },
    { href: '/dashboard/student/profile',         label: 'Profile',    icon: '\uD83D\uDC64', show: true },
    { href: '/dashboard/student/attendance',      label: 'Attendance', icon: '\uD83D\uDCC5', show: config?.feature_attendance !== false },
    { href: '/dashboard/student/exams',           label: 'Exams',      icon: '\uD83D\uDCDD', show: config?.feature_exams !== false },
    { href: '/dashboard/student/fees',            label: 'Fees',       icon: '\uD83D\uDCB3', show: config?.feature_fees !== false },
    { href: '/dashboard/student/timetable',       label: 'Timetable',  icon: '\uD83D\uDDD3\uFE0F', show: config?.feature_timetable !== false },
    { href: '/dashboard/student/resources',       label: 'Resources',  icon: '\uD83D\uDCDA', show: config?.feature_resources !== false },
    { href: '/dashboard/student/announcements',   label: 'Notices',    icon: '\uD83D\uDCE2', show: config?.feature_announcements !== false },
    { href: '/dashboard/student/change-password', label: 'Password',   icon: '\uD83D\uDD11', show: true },
  ].filter(item => item.show)

  const BOTTOM_TABS = [
    { href: '/dashboard/student',            icon: '\uD83C\uDFE0', label: 'Home',   show: true },
    { href: '/dashboard/student/attendance', icon: '\uD83D\uDCC5', label: 'Attend', show: config?.feature_attendance !== false },
    { href: '/dashboard/student/exams',      icon: '\uD83D\uDCDD', label: 'Exams',  show: config?.feature_exams !== false },
    { href: '/dashboard/student/fees',       icon: '\uD83D\uDCB3', label: 'Fees',   show: config?.feature_fees !== false },
  ].filter(t => t.show)

  // Auth guard — runs once on mount
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) window.location.href = '/login/student'
    })
  }, [])

  // Guard: maintenance, suspended, must_change_password
  useEffect(() => {
    if (config?.maintenance_mode) {
      window.location.href = '/maintenance'
      return
    }
    if (!student) return // context still loading

    if (student.account_status === 'SUSPENDED') {
      fetch('/api/auth/signout?type=student', { method: 'POST' }).finally(() => {
        window.location.href = '/login/student?error=suspended'
      })
      return
    }

    if (
      student.must_change_password &&
      pathname !== '/dashboard/student/change-password'
    ) {
      router.replace('/dashboard/student/change-password')
      return
    }

    setReady(true)
  }, [student, pathname, router, config])

  async function handleSignOut() {
    try { await fetch('/api/auth/signout?type=student', { method: 'POST' }) } catch (_) {}
    window.location.href = '/login/student'
  }

  const bannerOffset =
    (config?.marquee_enabled && config?.marquee_text ? 24 : 0) +
    (config?.student_portal_notice ? 28 : 0)

  // Avatar initials
  const initials = student?.name
    ? student.name.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()
    : '?'

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div
          className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
          style={{ borderColor: secondaryColor, borderTopColor: 'transparent' }}
        />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">

      {/* Marquee */}
      {config?.marquee_enabled && config?.marquee_text && (
        <div className="fixed top-0 inset-x-0 z-50 bg-teal-700 text-white text-xs py-1 overflow-hidden">
          <div className="whitespace-nowrap animate-marquee inline-block px-4">
            {config.marquee_text}
          </div>
        </div>
      )}

      {/* Portal Notice Banner */}
      {config?.student_portal_notice && (
        <div
          className="fixed inset-x-0 z-40 flex items-center justify-center gap-2 px-4 py-1.5 text-white text-xs font-medium"
          style={{ background: secondaryColor, top: config?.marquee_enabled ? '24px' : '0' }}
        >
          <span>\uD83D\uDCE2</span>
          <span>{config.student_portal_notice}</span>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside
        className="hidden lg:flex flex-col w-56 bg-white border-r border-gray-200 fixed inset-y-0 left-0 z-30"
        style={{ top: bannerOffset }}
      >
        {/* Logo & name */}
        <div className="px-5 py-4 border-b border-gray-100">
          {config?.logo_url && (
            <img src={config.logo_url} alt={instituteName} className="h-8 w-auto object-contain mb-1" />
          )}
          <p className="text-sm font-bold text-gray-900 truncate">{instituteName}</p>
          <p className="text-xs text-gray-400 mt-0.5">Student Portal</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
          {NAV.map(item => {
            const active = item.href === '/dashboard/student'
              ? pathname === item.href
              : pathname.startsWith(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition font-medium
                  ${active ? 'text-white' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}`}
                style={active ? { background: secondaryColor } : {}}
              >
                <span className="text-base">{item.icon}</span>
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* Student footer — click goes to profile */}
        <Link
          href="/dashboard/student/profile"
          className="px-4 py-4 border-t border-gray-100 flex items-center gap-3 hover:bg-gray-50 transition"
        >
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0 overflow-hidden"
            style={{ background: secondaryColor }}
          >
            {student?.profile_image_url ? (
              <img src={student.profile_image_url} className="w-8 h-8 object-cover" alt="" />
            ) : (
              initials
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-gray-800 truncate">{student?.name}</p>
            <p className="text-xs text-gray-400">View Profile</p>
          </div>
        </Link>
        <div className="px-4 pb-4">
          <button
            onClick={handleSignOut}
            className="w-full text-xs text-gray-500 hover:text-red-600 text-left transition font-medium"
          >
            Sign out \u2192
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div
        className="lg:hidden fixed inset-x-0 z-40 bg-white border-b border-gray-200 flex items-center justify-between px-4 h-14"
        style={{ top: bannerOffset }}
      >
        <div className="flex items-center gap-2">
          {config?.logo_url && (
            <img src={config.logo_url} alt="" className="h-7 w-auto object-contain" />
          )}
          <p className="text-sm font-bold text-gray-900 truncate max-w-[50%]">{instituteName}</p>
        </div>
        <button
          onClick={() => setMobileOpen(v => !v)}
          className="p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition"
          aria-label="Toggle menu"
        >
          <span className="text-lg">{mobileOpen ? '\u2715' : '\u2630'}</span>
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          style={{ top: bannerOffset + 56 }}
        >
          <div className="w-64 bg-white border-r border-gray-200 flex flex-col shadow-xl">
            <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
              {NAV.map(item => {
                const active = item.href === '/dashboard/student'
                  ? pathname === item.href
                  : pathname.startsWith(item.href)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition font-medium
                      ${active ? 'text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                    style={active ? { background: secondaryColor } : {}}
                  >
                    <span className="text-base">{item.icon}</span>
                    {item.label}
                  </Link>
                )
              })}
            </nav>
            <div className="px-4 py-4 border-t border-gray-100">
              <p className="text-xs font-semibold text-gray-800 truncate">{student?.name}</p>
              <p className="text-xs text-gray-400 mb-3">Student</p>
              <button
                onClick={handleSignOut}
                className="w-full text-xs text-gray-500 hover:text-red-600 text-left transition font-medium"
              >
                Sign out \u2192
              </button>
            </div>
          </div>
          <div className="flex-1 bg-black/30" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <main
        className="flex-1 lg:ml-56 overflow-y-auto"
        style={{ paddingTop: bannerOffset + 56 + 'px' }}
      >
        <div className="p-4 lg:p-6 pb-20 lg:pb-6">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-200 flex safe-bottom">
        {BOTTOM_TABS.map(tab => {
          const active = tab.href === '/dashboard/student'
            ? pathname === tab.href
            : pathname.startsWith(tab.href)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className="flex-1 flex flex-col items-center justify-center py-2 gap-0.5 transition"
              style={active ? { color: secondaryColor } : { color: '#6b7280' }}
            >
              <span className="text-xl">{tab.icon}</span>
              <span className="text-[10px] font-medium">{tab.label}</span>
            </Link>
          )
        })}
        <button
          onClick={() => setMobileOpen(true)}
          className="flex-1 flex flex-col items-center justify-center py-2 gap-0.5 text-gray-500"
        >
          <span className="text-xl">\u22EF</span>
          <span className="text-[10px] font-medium">More</span>
        </button>
      </div>

    </div>
  )
}
