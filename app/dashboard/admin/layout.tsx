// app/dashboard/admin/layout.tsx
'use client'

import { useState, useEffect } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { createClient } from '@/lib/supabase/client'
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
  { href: '/dashboard/admin/subjects',         label: 'Subjects',        icon: '📖' },
  { href: '/dashboard/admin/settings',         label: 'Settings',        icon: '⚙️' },
]

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { config, user } = useGlobalConfig()

  const [adminName,   setAdminName]   = useState(user?.name ?? '')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [signingOut,  setSigningOut]  = useState(false)

  const instituteName = config?.name     ?? 'Institute'
  const logoUrl       = config?.logo_url ?? null

  useEffect(() => {
    if (user?.name) { setAdminName(user.name); return }
    supabase.auth.getUser().then(({ data: { user: u } }) => {
      if (!u) return
      supabase.from('admins').select('name').eq('auth_user_id', u.id).maybeSingle()
        .then(({ data }) => { if (data?.name) setAdminName(data.name) })
    })
  }, [user])

  async function handleSignOut() {
    setSigningOut(true)
    // Use server-side signout to properly clear sb-* cookies on Vercel.
    // Browser-only supabase.auth.signOut() does not clear server cookies.
    try {
      await fetch('/api/auth/signout?type=admin', { method: 'POST' })
    } catch (_) {
      // ignore — redirect regardless
    }
    window.location.href = '/login'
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
            Welcome, <span className="font-medium text-gray-900">{adminName || 'Admin'}</span>
          </span>
        </header>

        <main className="flex-1 overflow-y-auto px-4 lg:px-6 py-6">
          {children}
        </main>
      </div>
    </div>
  )
}
