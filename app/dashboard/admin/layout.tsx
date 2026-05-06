// app/dashboard/admin/layout.tsx
'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import Sidebar, { NavItem } from '@/components/layout/Sidebar'

const supabase = createClient()

const ADMIN_NAV: NavItem[] = [
  { href: '/dashboard/admin',                  label: 'Dashboard',       icon: '▦'  },
  { href: '/dashboard/admin/students',         label: 'Students',        icon: '🎓' },
  { href: '/dashboard/admin/batches',          label: 'Batches',         icon: '📚' },
  { href: '/dashboard/admin/attendance',       label: 'Attendance',      icon: '✅' },
  { href: '/dashboard/admin/exams',            label: 'Exams & Results', icon: '📝' },
  { href: '/dashboard/admin/fees',             label: 'Fees',            icon: '💰' },
  { href: '/dashboard/admin/timetable',        label: 'Timetable',       icon: '🗓️' },
  { href: '/dashboard/admin/announcements',    label: 'Announcements',   icon: '📢' },
  { href: '/dashboard/admin/resources',        label: 'Resources',       icon: '📁' },
  { href: '/dashboard/admin/student-accounts', label: 'Accounts',        icon: '👤' },
  { href: '/dashboard/admin/settings',         label: 'Settings',        icon: '⚙️' },
]

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router  = useRouter()
  const { config } = useGlobalConfig()

  const [adminName,    setAdminName]    = useState('')
  const [sidebarOpen,  setSidebarOpen]  = useState(false)
  const [signingOut,   setSigningOut]   = useState(false)
  const [authChecked,  setAuthChecked]  = useState(false)

  const instituteName = config?.name     ?? 'Bansal Classes'
  const logoUrl       = config?.logo_url ?? null

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.replace('/login'); return }

      // Check admins table directly — NOT the users table
      // (The users table may not exist or may not have this user)
      supabase
        .from('admins')
        .select('id, name')
        .eq('auth_user_id', user.id)
        .maybeSingle()
        .then(({ data: adminRow }) => {
          if (!adminRow) {
            // Not an admin — redirect away
            router.replace('/login')
            return
          }
          // Use name from admins table, fall back to auth email
          setAdminName(adminRow.name ?? user.email ?? 'Admin')
          setAuthChecked(true)
        })
    })
  }, [router])

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await supabase.auth.signOut()
    } catch (_) {
      // ignore errors — still redirect
    }
    // Hard navigate so Next.js re-runs middleware with cleared session
    window.location.href = '/login'
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar
        instituteName={instituteName}
        logoUrl={logoUrl}
        adminName={adminName}
        role="admin"
        navItems={ADMIN_NAV}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onSignOut={handleSignOut}
        signingOut={signingOut}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <header className="flex items-center justify-between
                           px-4 lg:px-6 py-4
                           bg-white border-b border-gray-200 flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition"
            aria-label="Open menu"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <div className="hidden lg:block" />

          <span className="text-sm text-gray-500">
            Welcome, <span className="font-medium text-gray-900">{adminName}</span>
          </span>
        </header>

        <main className="flex-1 overflow-y-auto px-4 lg:px-6 py-6">
          {children}
        </main>
      </div>
    </div>
  )
}
