// app/dashboard/admin/layout.tsx
'use client'

import { useState, useEffect, useMemo } from 'react'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { createClient } from '@/lib/supabase/client'
import { useAdminPermissions } from '@/hooks/useAdminPermissions'
import FeatureGate from '@/components/FeatureGate'
import Sidebar, { NavItem } from '@/components/layout/Sidebar'

const supabase = createClient()

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { config, user } = useGlobalConfig()
  const me = useAdminPermissions()

  const [adminName,      setAdminName]      = useState(user?.name ?? '')
  const [sidebarOpen,    setSidebarOpen]    = useState(false)
  const [signingOut,     setSigningOut]     = useState(false)
  const [sessionReady,   setSessionReady]   = useState(false)
  const [openGrievances, setOpenGrievances] = useState(0)
  const [newEnquiries,   setNewEnquiries]   = useState(0)

  const instituteName = config?.name     ?? 'Institute'
  const logoUrl       = config?.logo_url ?? null

  // Poll open grievance count every 2 min for sidebar badge
  useEffect(() => {
    async function fetchOpenCount() {
      const { count } = await supabase
        .from('grievances')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'open')
      setOpenGrievances(count ?? 0)
    }
    fetchOpenCount()
    const interval = setInterval(fetchOpenCount, 120_000)
    return () => clearInterval(interval)
  }, [])

  // Poll new enquiry count every 2 min for sidebar badge
  useEffect(() => {
    async function fetchEnquiryCount() {
      const { count } = await supabase
        .from('enquiries')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'new')
      setNewEnquiries(count ?? 0)
    }
    fetchEnquiryCount()
    const interval = setInterval(fetchEnquiryCount, 120_000)
    return () => clearInterval(interval)
  }, [])

  // Build nav dynamically from feature flags.
  const ADMIN_NAV: NavItem[] = useMemo(() => [
    { href: '/dashboard/admin',                   label: 'Dashboard',       icon: 'dashboard'   },
    { href: '/dashboard/admin/students',          label: 'Students',        icon: 'students'    },
    { href: '/dashboard/admin/batches',           label: 'Batches',         icon: 'batches'     },
    ...(config?.feature_attendance !== false    ? [{ href: '/dashboard/admin/attendance',    label: 'Attendance',      icon: 'attendance'   }] : []),
    ...(config?.feature_exams !== false         ? [{ href: '/dashboard/admin/exams',         label: 'Exams & Results', icon: 'exams'        }] : []),
    ...(config?.feature_fees !== false          ? [{ href: '/dashboard/admin/fees',          label: 'Fees',            icon: 'fees'         }] : []),
    ...(config?.feature_timetable !== false     ? [{ href: '/dashboard/admin/timetable',     label: 'Timetable',       icon: 'timetable'    }] : []),
    ...(config?.feature_announcements !== false ? [{ href: '/dashboard/admin/announcements', label: 'Announcements',   icon: 'announcements', badge: 'urgent' }] : []),
    { href: '/dashboard/admin/enquiries',         label: 'Enquiries',       icon: 'enquiries',   count: newEnquiries },
    { href: '/dashboard/admin/grievances',        label: 'Grievances',      icon: 'grievances',  count: openGrievances },
    ...(config?.feature_resources !== false     ? [{ href: '/dashboard/admin/resources',     label: 'Resources',       icon: 'resources'    }] : []),
    { href: '/dashboard/admin/student-accounts', label: 'Accounts',         icon: 'accounts'    },
    { href: '/dashboard/admin/subjects',          label: 'Subjects',         icon: 'subjects'    },
    { href: '/admin/cms',                         label: 'Page Editor',      icon: 'cms'         },
    ...(me.permissions?.can_manage_admins ? [{ href: '/admin/team', label: 'Admin Team', icon: 'team' }] : []),
    ...(me.is_platform_owner ? [{ href: '/admin/superadmin', label: 'Institutes', icon: 'home' }] : []),
    { href: '/dashboard/admin/settings',          label: 'Settings',         icon: 'settings'    },
    { href: '/account/password',                  label: 'Change Password',  icon: 'superadmin'  },
  ], [config, openGrievances, newEnquiries, me.permissions, me.is_platform_owner])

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
    } catch {}
    window.location.href = '/portal'
  }

  return (
    <div className="flex h-screen bg-gray-50 page-bg overflow-hidden">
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
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-3">
            {sessionReady && (
              <div className="h-8 w-8 rounded-full bg-teal-100 flex items-center justify-center
                              text-teal-700 text-xs font-semibold">
                {adminName?.charAt(0)?.toUpperCase() ?? '?'}
              </div>
            )}
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <FeatureGate>{children}</FeatureGate>
        </main>
      </div>
    </div>
  )
}
