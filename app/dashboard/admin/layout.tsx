// app/dashboard/admin/layout.tsx
'use client'

import { useState, useEffect } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { createClient } from '@/lib/supabase/client'
import Sidebar, { NavItem } from '@/components/layout/Sidebar'

const supabase = createClient()

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { config, user } = useGlobalConfig()

  const [adminName,    setAdminName]    = useState(user?.name ?? '')
  const [sidebarOpen,  setSidebarOpen]  = useState(false)
  const [signingOut,   setSigningOut]   = useState(false)
  const [sessionReady, setSessionReady] = useState(false)

  const instituteName = config?.name     ?? 'Institute'
  const logoUrl       = config?.logo_url ?? null

  // Build nav dynamically from feature flags.
  // app/admin/* pages (cms, team, superadmin) each self-guard via useAdminPermissions.
  const ADMIN_NAV: NavItem[] = [
    { href: '/dashboard/admin',                   label: 'Dashboard',       icon: 'dashboard'   },
    { href: '/dashboard/admin/students',          label: 'Students',        icon: 'students'    },
    { href: '/dashboard/admin/batches',           label: 'Batches',         icon: 'batches'     },
    ...(config?.feature_attendance !== false    ? [{ href: '/dashboard/admin/attendance',    label: 'Attendance',      icon: 'attendance'   }] : []),
    ...(config?.feature_exams !== false         ? [{ href: '/dashboard/admin/exams',         label: 'Exams & Results', icon: 'exams'        }] : []),
    ...(config?.feature_fees !== false          ? [{ href: '/dashboard/admin/fees',          label: 'Fees',            icon: 'fees'         }] : []),
    ...(config?.feature_timetable !== false     ? [{ href: '/dashboard/admin/timetable',     label: 'Timetable',       icon: 'timetable'    }] : []),
    ...(config?.feature_announcements !== false ? [{ href: '/dashboard/admin/announcements', label: 'Announcements',   icon: 'announcements', badge: 'urgent' }] : []),
    ...(config?.feature_resources !== false     ? [{ href: '/dashboard/admin/resources',     label: 'Resources',       icon: 'resources'    }] : []),
    { href: '/dashboard/admin/grievances',        label: 'Grievances',       icon: 'grievances'  },
    { href: '/dashboard/admin/student-accounts', label: 'Accounts',         icon: 'accounts'    },
    { href: '/dashboard/admin/subjects',          label: 'Subjects',         icon: 'subjects'    },
    { href: '/admin/cms',                         label: 'Page Editor',      icon: 'cms'         },
    { href: '/admin/team',                        label: 'Admin Team',       icon: 'team'        },
    { href: '/admin/superadmin',                  label: 'Superadmin',       icon: 'superadmin'  },
    { href: '/dashboard/admin/settings',          label: 'Settings',         icon: 'settings'    },
  ]

  useEffect(() => {
    async function boot() {
      const { data: { session } } = await supabase.auth.getSession()
      setSessionReady(!!session)
      if (user?.name) { setAdminName(user.name); return }
      if (!session?.user) return
      const { data } = await supabase
        .from('admins')
        .select('name')
        .eq('auth_user_id', session.user.id)
        .maybeSingle()
      if (data?.name) setAdminName(data.name)
    }
    boot()
  }, [user])

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await fetch('/api/auth/signout?type=admin', { method: 'POST' })
    } catch (_) {}
    window.location.href = '/portal'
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
        {/* Maintenance Mode Banner */}
        {config?.maintenance_mode && (
          <div className="flex items-center justify-center gap-2 px-4 py-2 bg-amber-500 text-white text-xs font-medium">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
            <span>Maintenance Mode is ON — students cannot access the portal.</span>
          </div>
        )}

        {/* Topbar */}
        <header className="flex items-center justify-between px-4 lg:px-6 py-4 bg-white border-b border-gray-200 flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition"
            aria-label="Open menu"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-3">
            {config?.admission_open && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-full border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                Admissions Open
              </span>
            )}
            <span className="text-sm text-gray-500">
              Welcome, <span className="font-medium text-gray-900">{adminName || 'Admin'}</span>
            </span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 lg:px-6 py-6">
          {sessionReady ? children : (
            <div className="flex items-center justify-center h-full">
              <div className="flex flex-col items-center gap-3 text-gray-400">
                <div className="h-8 w-8 rounded-full border-4 border-teal-200 border-t-teal-600 animate-spin" />
                <p className="text-sm">Loading…</p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
