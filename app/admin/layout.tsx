'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { useAdminPermissions } from '@/hooks/useAdminPermissions'
import FeatureGate from '@/components/FeatureGate'
import { featureForPath, isFeatureOn } from '@/lib/features'
import {
  LayoutDashboard, Users, BookOpen, CalendarCheck, FileText,
  CreditCard, Bell, Globe, UserCog, Building2, KeyRound, Settings,
  Menu, LogOut, ChevronRight,
} from 'lucide-react'

type AdminRole = 'superadmin' | 'owner_admin' | 'content_admin' | 'ops_admin' | 'read_only'

type NavItem = {
  href: string
  label: string
  Icon: React.FC<{ size?: number; strokeWidth?: number; className?: string }>
  section: string
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard/admin',              label: 'Dashboard',      Icon: LayoutDashboard, section: 'core' },
  { href: '/dashboard/admin/students',     label: 'Students',       Icon: Users,           section: 'core' },
  { href: '/dashboard/admin/batches',      label: 'Batches',        Icon: BookOpen,        section: 'core' },
  { href: '/dashboard/admin/attendance',   label: 'Attendance',     Icon: CalendarCheck,   section: 'core' },
  { href: '/dashboard/admin/exams',        label: 'Exams',          Icon: FileText,        section: 'core' },
  { href: '/dashboard/admin/fees',         label: 'Fees',           Icon: CreditCard,      section: 'core' },
  { href: '/admin/announcements',          label: 'Announcements',  Icon: Bell,            section: 'comms' },
  { href: '/admin/cms',                    label: 'Website CMS',    Icon: Globe,           section: 'comms' },
  { href: '/admin/team',                   label: 'Admin Team',     Icon: UserCog,         section: 'mgmt' },
  { href: '/admin/superadmin',             label: 'Institutes',     Icon: Building2,       section: 'mgmt' },
  { href: '/dashboard/admin/settings',     label: 'Settings',       Icon: Settings,        section: 'mgmt' },
  { href: '/account/password',             label: 'Change Password', Icon: KeyRound,       section: 'mgmt' },
]

const SECTIONS = [
  { key: 'core',  label: 'Management' },
  { key: 'comms', label: 'Content & Comms' },
  { key: 'mgmt',  label: 'Administration' },
]

const BOTTOM_TABS = [
  { href: '/dashboard/admin',            Icon: LayoutDashboard, label: 'Home' },
  { href: '/dashboard/admin/students',   Icon: Users,           label: 'Students' },
  { href: '/dashboard/admin/attendance', Icon: CalendarCheck,   label: 'Attend.' },
  { href: '/dashboard/admin/exams',      Icon: FileText,        label: 'Exams' },
]

const FULL_HEIGHT_PATHS = ['/admin/cms/']

function getInitials(name: string) {
  return name.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { config } = useGlobalConfig()
  const me = useAdminPermissions()
  const accent   = config?.primary_color ?? '#0f766e'
  const pathname = usePathname()
  const router   = useRouter()
  const [open, setOpen] = useState(false)
  const [admin, setAdmin] = useState<{ name: string; email: string; role: AdminRole } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/admin/me', { credentials: 'include' })
      .then(async r => {
        if (r.status === 403) {
          setLoading(false)
          router.replace('/portal?error=access_denied')
          return null
        }
        if (!r.ok) {
          setLoading(false)
          router.replace('/portal')
          return null
        }
        return r.json()
      })
      .then(data => {
        if (!data) return
        setAdmin(data as { name: string; email: string; role: AdminRole })
        setLoading(false)
      })
      .catch(() => {
        setLoading(false)
        router.replace('/portal')
      })
  }, [router])

  const isOn = ({ href }: { href: string }) => {
    if (href === '/admin/superadmin') return me.is_platform_owner
    if (href === '/admin/team') return !!me.permissions?.can_manage_admins
    const feature = featureForPath(href)
    return !feature || isFeatureOn(config, feature)
  }

  function isActive(href: string) {
    if (href === '/dashboard/admin') return pathname === '/dashboard/admin'
    if (href === '/admin') return pathname === '/admin'
    return pathname.startsWith(href)
  }

  async function handleSignOut() {
    const { createClient } = await import('@/lib/supabase/client')
    await createClient().auth.signOut()
    router.replace('/portal')
  }

  const crumbItem = NAV_ITEMS.find(item => {
    if (item.href === '/dashboard/admin') return pathname === '/dashboard/admin'
    return pathname.startsWith(item.href)
  })
  const breadcrumb = crumbItem?.label ?? 'Admin'
  const role = admin?.role ?? ''

  const isFullHeight = FULL_HEIGHT_PATHS.some(p => pathname.startsWith(p))
    && pathname !== '/admin/cms'

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin mx-auto mb-3"
               style={{ borderColor: accent, borderTopColor: 'transparent' }} />
          <p className="text-xs text-gray-400 font-medium">Loading admin panel…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] page-bg flex">
      {open && <div className="fixed inset-0 bg-black/30 z-30 lg:hidden backdrop-blur-sm" onClick={() => setOpen(false)} />}

      {/* ── Sidebar ─────────────────────────────────────── */}
      <aside className={`fixed top-0 left-0 h-full w-60 bg-white border-r border-gray-200/80 z-40 flex flex-col transition-transform duration-200 ${
        open ? 'translate-x-0' : '-translate-x-full'
      } lg:translate-x-0 lg:static lg:h-auto`}>

        {/* Logo row */}
        <div className="px-5 h-14 border-b border-gray-100 flex items-center gap-3 flex-shrink-0">
          {config?.logo_url ? (
            <img src={config.logo_url} alt="" className="h-7 w-auto object-contain" />
          ) : (
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
              style={{ backgroundColor: accent }}
            >
              {(config?.name ?? 'A')[0]}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900 truncate leading-tight">{config?.name ?? 'Admin Panel'}</p>
            <p className="text-[10px] text-gray-400 capitalize leading-tight">{role.replace(/_/g, ' ')}</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-3 overflow-y-auto">
          {SECTIONS.map(section => {
            const sectionItems = NAV_ITEMS.filter(i => i.section === section.key && isOn(i))
            if (sectionItems.length === 0) return null
            return (
              <div key={section.key} className="mb-5">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 px-2 mb-1.5">
                  {section.label}
                </p>
                <div className="space-y-0.5">
                  {sectionItems.map(item => {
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
                </div>
              </div>
            )
          })}
        </nav>

        {/* User footer */}
        <div className="px-3 py-3 border-t border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0"
              style={{ backgroundColor: accent }}
            >
              {admin ? getInitials(admin.name ?? '') : '—'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-gray-900 truncate leading-tight">{admin?.name ?? 'Admin'}</p>
              <p className="text-[10px] text-gray-400 truncate capitalize">{role.replace(/_/g, ' ')}</p>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="w-full mt-1 flex items-center justify-center gap-1.5 text-xs text-gray-500 hover:text-red-600 py-1.5 rounded-lg hover:bg-red-50 transition font-medium"
          >
            <LogOut size={12} strokeWidth={1.75} />
            Sign out
          </button>
        </div>
      </aside>

      {/* ── Main ─────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Desktop topbar */}
        <header className="hidden lg:flex sticky top-0 z-20 bg-white border-b border-gray-200/80 px-6 h-14 items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-1.5 text-sm">
            <span className="text-gray-400 font-medium">Admin</span>
            {pathname !== '/dashboard/admin' && pathname !== '/admin' && (
              <>
                <ChevronRight size={14} className="text-gray-300" />
                <span className="font-semibold text-gray-800">{breadcrumb}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[11px] text-gray-500 capitalize px-2.5 py-1 bg-gray-100 rounded-full font-medium">
              {role.replace(/_/g, ' ')}
            </span>
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold"
              style={{ backgroundColor: accent }}
            >
              {admin ? getInitials(admin.name ?? '') : '—'}
            </div>
          </div>
        </header>

        {/* Mobile topbar */}
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-gray-200/80 px-4 h-14 flex items-center justify-between flex-shrink-0">
          <button onClick={() => setOpen(true)} className="p-1.5 rounded-lg hover:bg-gray-100 transition" aria-label="Open menu">
            <Menu size={20} className="text-gray-600" strokeWidth={1.75} />
          </button>
          <p className="text-sm font-semibold text-gray-900">{breadcrumb}</p>
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold"
            style={{ backgroundColor: accent }}
          >
            {admin ? getInitials(admin.name ?? '') : '—'}
          </div>
        </header>

        {isFullHeight ? (
          <div className="flex-1 flex flex-col overflow-hidden">
            {children}
          </div>
        ) : (
          <main className="flex-1 p-4 lg:p-6 pb-20 lg:pb-6">
            <FeatureGate>{children}</FeatureGate>
          </main>
        )}
      </div>

      {/* Mobile bottom tabs */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-200 flex safe-area-inset-bottom">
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
