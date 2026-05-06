// app/dashboard/student/layout.tsx
'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

const NAV = [
  { href: '/dashboard/student',               label: 'Home',          icon: '🏠' },
  { href: '/dashboard/student/attendance',    label: 'Attendance',    icon: '📅' },
  { href: '/dashboard/student/exams',         label: 'Exams',         icon: '📝' },
  { href: '/dashboard/student/fees',          label: 'Fees',          icon: '💳' },
  { href: '/dashboard/student/timetable',     label: 'Timetable',     icon: '🗓' },
  { href: '/dashboard/student/resources',     label: 'Resources',     icon: '📚' },
  { href: '/dashboard/student/announcements', label: 'Notices',       icon: '📢' },
  { href: '/dashboard/student/change-password', label: 'Password',   icon: '🔑' },
]

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [studentName, setStudentName] = useState('')
  const [instituteName, setInstituteName] = useState('Bansal Classes')
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.replace('/student-login'); return }

      const { data: userData } = await supabase
        .from('users')
        .select('name, role')
        .eq('auth_user_id', user.id)
        .single()

      if (!userData || userData.role !== 'student') {
        router.replace('/student-login')
        return
      }

      // Check force password reset
      const { data: studentData } = await supabase
        .from('students')
        .select('must_change_password, account_status')
        .eq('auth_user_id', user.id)
        .single()

      if (studentData?.must_change_password &&
          pathname !== '/dashboard/student/change-password') {
        router.replace('/dashboard/student/change-password')
        return
      }

      if (studentData?.account_status === 'SUSPENDED') {
        await supabase.auth.signOut()
        router.replace('/student-login?error=suspended')
        return
      }

      setStudentName(userData.name ?? '')

      const { data: settings } = await supabase
        .from('tenant_settings')
        .select('name')
        .single()
      if (settings?.name) setInstituteName(settings.name)
    }
    load()
  }, [pathname])

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.replace('/student-login')
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">

      {/* ── Sidebar (desktop) ── */}
      <aside className="hidden lg:flex flex-col w-56 bg-white border-r border-gray-200
                         fixed inset-y-0 left-0 z-30">
        {/* Logo */}
        <div className="px-5 py-4 border-b border-gray-100">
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
              <Link key={item.href} href={item.href}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm
                                transition font-medium
                                ${active
                                  ? 'bg-blue-50 text-blue-700'
                                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                                }`}>
                <span className="text-base">{item.icon}</span>
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* User + sign out */}
        <div className="px-4 py-4 border-t border-gray-100">
          <p className="text-xs font-semibold text-gray-800 truncate">{studentName}</p>
          <p className="text-xs text-gray-400 mb-3">Student</p>
          <button onClick={handleSignOut}
                  className="w-full text-xs text-gray-500 hover:text-red-600 text-left
                             transition font-medium">
            Sign out →
          </button>
        </div>
      </aside>

      {/* ── Mobile header ── */}
      <div className="lg:hidden fixed top-0 inset-x-0 z-40 bg-white border-b border-gray-200
                      flex items-center justify-between px-4 h-14">
        <p className="text-sm font-bold text-gray-900">{instituteName}</p>
        <button onClick={() => setMobileOpen(v => !v)}
                className="p-2 rounded-lg hover:bg-gray-100 transition">
          {mobileOpen ? (
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12"/>
            </svg>
          ) : (
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 12h18M3 6h18M3 18h18"/>
            </svg>
          )}
        </button>
      </div>

      {/* Mobile nav drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-30 bg-black/20"
             onClick={() => setMobileOpen(false)}>
          <div className="absolute left-0 top-14 bottom-0 w-64 bg-white border-r border-gray-200
                          flex flex-col"
               onClick={e => e.stopPropagation()}>
            <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
              {NAV.map(item => {
                const active = item.href === '/dashboard/student'
                  ? pathname === item.href
                  : pathname.startsWith(item.href)
                return (
                  <Link key={item.href} href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm
                                    transition font-medium
                                    ${active
                                      ? 'bg-blue-50 text-blue-700'
                                      : 'text-gray-600 hover:bg-gray-100'
                                    }`}>
                    <span className="text-base">{item.icon}</span>
                    {item.label}
                  </Link>
                )
              })}
            </nav>
            <div className="px-4 py-4 border-t border-gray-100">
              <p className="text-xs font-semibold text-gray-800">{studentName}</p>
              <button onClick={handleSignOut}
                      className="text-xs text-red-500 mt-2 font-medium">
                Sign out →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Main content ── */}
      <main className="flex-1 lg:ml-56">
        <div className="pt-14 lg:pt-0">
          <div className="px-4 sm:px-6 lg:px-8 py-6">
            {children}
          </div>
        </div>
      </main>

    </div>
  )
}