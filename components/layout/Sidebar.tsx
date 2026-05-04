'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type NavItem = {
  label: string
  href: string
  featureFlag?: keyof {
    feature_timetable: boolean
    feature_exams: boolean
    feature_resources: boolean
    feature_announcements: boolean
  }
}

const ADMIN_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard/admin' },
  { label: 'Students', href: '/dashboard/admin/students' },
  { label: 'Batches', href: '/dashboard/admin/batches' },
  { label: 'Attendance', href: '/dashboard/admin/attendance' },
  { label: 'Attendance History', href: '/dashboard/admin/attendance/history' },
  { label: 'Fees', href: '/dashboard/admin/fees' },
  { label: 'Exams & Results', href: '/dashboard/admin/exams', featureFlag: 'feature_exams' },
  { label: 'Timetable', href: '/dashboard/admin/timetable', featureFlag: 'feature_timetable' },
  { label: 'Resources', href: '/dashboard/admin/resources', featureFlag: 'feature_resources' },
  { label: 'Announcements', href: '/dashboard/admin/announcements', featureFlag: 'feature_announcements' },
  { label: 'Settings', href: '/dashboard/admin/settings' },
]

const STUDENT_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard/student' },
  { label: 'My Fees', href: '/dashboard/student/fees' },
  { label: 'Attendance', href: '/dashboard/student/attendance' },
  { label: 'Results', href: '/dashboard/student/exams', featureFlag: 'feature_exams' },
  { label: 'Timetable', href: '/dashboard/student/timetable', featureFlag: 'feature_timetable' },
  { label: 'Resources', href: '/dashboard/student/resources', featureFlag: 'feature_resources' },
  { label: 'Announcements', href: '/dashboard/student/announcements', featureFlag: 'feature_announcements' },
  { label: 'Change Password', href: '/dashboard/student/change-password' },
]

export default function Sidebar() {
  const { user, config } = useGlobalConfig()
  const pathname = usePathname()
  const router = useRouter()

  const navItems = user?.role === 'student' ? STUDENT_NAV : ADMIN_NAV

  const isVisible = (item: NavItem): boolean => {
    if (!item.featureFlag || !config) return true
    return config[item.featureFlag] === true
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.replace('/login')
  }

  return (
    <aside className="w-60 shrink-0 h-screen sticky top-0 bg-white border-r border-gray-200 flex flex-col">
      {/* Logo / Institute name */}
      <div className="px-5 py-4 border-b border-gray-100">
        {config?.logo_url ? (
          <img
            src={config.logo_url}
            alt={config.name}
            className="h-8 object-contain mb-1"
          />
        ) : (
          <p className="font-bold text-gray-800 text-base truncate">
            {config?.name ?? 'Bansal Classes'}
          </p>
        )}
        <p className="text-xs text-gray-400 capitalize">{user?.role ?? ''}</p>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
        {navItems.filter(isVisible).map(item => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/')
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? 'bg-teal-50 text-teal-700'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-800'
              }`}
            >
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* User + signout */}
      <div className="px-4 py-4 border-t border-gray-100">
        <p className="text-xs text-gray-500 truncate mb-2">{user?.name ?? user?.email ?? ''}</p>
        <button
          onClick={handleLogout}
          className="w-full text-left text-sm text-red-500 hover:text-red-700 font-medium transition"
        >
          Sign out
        </button>
      </div>
    </aside>
  )
}