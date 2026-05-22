'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

type AdminRole = 'superadmin' | 'owner_admin' | 'content_admin' | 'ops_admin' | 'read_only'

type NavItem = {
  href: string
  label: string
  icon: string
  section: string
}

// ── Management pages live under /dashboard/admin/*
// ── Superadmin-specific pages live under /admin/*
const NAV_ITEMS: NavItem[] = [
  // Management (all point to /dashboard/admin/*)
  { href: '/dashboard/admin',              label: 'Dashboard',     icon: '🏠', section: 'core' },
  { href: '/dashboard/admin/students',     label: 'Students',      icon: '🎓', section: 'core' },
  { href: '/dashboard/admin/batches',      label: 'Batches',       icon: '🗂️', section: 'core' },
  { href: '/dashboard/admin/attendance',   label: 'Attendance',    icon: '📅', section: 'core' },
  { href: '/dashboard/admin/exams',        label: 'Exams',         icon: '📝', section: 'core' },
  { href: '/dashboard/admin/fees',         label: 'Fees',          icon: '💳', section: 'core' },
  // Content & Comms
  { href: '/admin/announcements',          label: 'Announcements', icon: '📢', section: 'comms' },
  { href: '/admin/cms',                    label: 'Website CMS',   icon: '🌐', section: 'comms' },
  // Administration (superadmin section — /admin/*)
  { href: '/admin/team',                   label: 'Team',          icon: '👥', section: 'mgmt' },
  { href: '/admin/superadmin',             label: 'Admin Accounts',icon: '🔐', section: 'mgmt' },
  { href: '/dashboard/admin/settings',     label: 'Settings',      icon: '⚙️', section: 'mgmt' },
]

const SECTIONS = [
  { key: 'core',  label: 'Management' },
  { key: 'comms', label: 'Content & Comms' },
  { key: 'mgmt',  label: 'Administration' },
]

const BOTTOM_TABS = [
  { href: '/dashboard/admin',            icon: '🏠', label: 'Home' },
  { href: '/dashboard/admin/students',   icon: '🎓', label: 'Students' },
  { href: '/dashboard/admin/attendance', icon: '📅', label: 'Attend.' },
  { href: '/dashboard/admin/exams',      icon: '📝', label: 'Exams' },
]

// Pages that need full-viewport height and must NOT be wrapped in the
// padded <main> container (e.g. the CMS split-pane editor).
const FULL_HEIGHT_PATHS = [
  '/admin/cms/',   // matches /admin/cms/[pageId] editor
]

function getInitials(name: string) {
  return name.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { config } = useGlobalConfig()
  const accent   = config?.primary_color ?? '#0f766e'
  const pathname = usePathname()
  const router   = useRouter()
  const [open, setOpen] = useState(false)
  const [admin, setAdmin] = useState<{ name: string; email: string; role: AdminRole } | null>(null)
  const [loading, setLoading] = useState(true)

  // FIX: Use /api/admin/me which internally calls requireAdmin() with the
  // service-role client for the admins table lookup. The old approach used
  // the anon-key Supabase client directly against the admins table, which
  // is subject to RLS — if the policy returned no rows (e.g. tenant_id
  // mismatch, or policy gap) the layout redirected to /portal, producing
  // the black screen on the CMS editor and other /admin/* pages.
  useEffect(() => {
    fetch('/api/admin/me', { credentials: 'include' })
      .then(r => {
        if (r.status === 403) {
          router.replace('/portal?error=access_denied')
          return null
        }
        if (!r.ok) {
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
      .catch(() => router.replace('/portal'))
  }, [router])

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

  // FIX: Detect whether the current page needs a full-viewport layout.
  // The CMS editor uses h-[calc(100vh-4rem)] and must not be wrapped in
  // the padded <main> container — that padding breaks the split-pane layout
  // and causes the preview/editor panels to overflow off-screen.
  const isFullHeight = FULL_HEIGHT_PATHS.some(p => pathname.startsWith(p))
    && pathname !== '/admin/cms' // the CMS index list page IS padded normally

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-t-transparent rounded-full animate-spin mx-auto mb-3"
               style={{ borderColor: accent, borderTopColor: 'transparent' }} />
          <p className="text-sm text-gray-500">Loading admin panel…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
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
                {(config?.name ?? 'A')[0]}
              </div>
          }
          <div className="min-w-0">
            <p className="text-sm font-bold text-gray-900 truncate">{config?.name ?? 'Admin Panel'}</p>
            <p className="text-xs text-gray-400 capitalize">{role.replace('_', ' ')} Portal</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto">
          {SECTIONS.map(section => {
            const sectionItems = NAV_ITEMS.filter(i => i.section === section.key)
            if (sectionItems.length === 0) return null
            return (
              <div key={section.key} className="mb-4">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 px-3 mb-1">
                  {section.label}
                </p>
                <div className="space-y-0.5">
                  {sectionItems.map(item => {
                    const active = isActive(item.href)
                    return (
                      <Link key={item.href} href={item.href}
                        onClick={() => setOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition font-medium ${
                          active ? 'text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100'
                        }`}
                        style={active ? { backgroundColor: accent } : {}}>
                        <span className="text-base">{item.icon}</span>
                        {item.label}
                      </Link>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>

        {/* Admin Footer */}
        <div className="px-4 py-4 border-t border-gray-100">
          <div className="flex items-center gap-3 p-2 rounded-xl">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                 style={{ backgroundColor: accent }}>
              {admin ? getInitials(admin.name ?? '') : '…'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">{admin?.name ?? 'Admin'}</p>
              <p className="text-xs text-gray-400 truncate capitalize">{role.replace('_', ' ')}</p>
            </div>
          </div>
          <button onClick={handleSignOut}
            className="w-full mt-2 text-xs text-gray-500 hover:text-red-500 py-1.5 rounded-lg hover:bg-red-50 transition font-medium">
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Desktop topbar */}
        <header className="hidden lg:flex sticky top-0 z-20 bg-white border-b border-gray-200 px-6 py-3 items-center justify-between">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-gray-400">Admin</span>
            {pathname !== '/dashboard/admin' && pathname !== '/admin' && (
              <>
                <span className="text-gray-300">/</span>
                <span className="font-semibold text-gray-800">{breadcrumb}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400 capitalize px-2.5 py-1 bg-gray-100 rounded-full font-medium">
              {role.replace('_', ' ')}
            </span>
            <div className="w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs font-bold"
                 style={{ backgroundColor: accent }}>
              {admin ? getInitials(admin.name ?? '') : '…'}
            </div>
          </div>
        </header>

        {/* Mobile topbar */}
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
          <button onClick={() => setOpen(true)} className="p-1.5 rounded-lg hover:bg-gray-100 transition">
            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <p className="text-sm font-semibold text-gray-900">{breadcrumb}</p>
          <div className="w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs font-bold"
               style={{ backgroundColor: accent }}>
            {admin ? getInitials(admin.name ?? '') : '…'}
          </div>
        </header>

        {/* FIX: Full-height pages (CMS editor) render without padding wrapper.
              Normal pages keep the padded <main> container as before. */}
        {isFullHeight ? (
          <div className="flex-1 flex flex-col overflow-hidden">
            {children}
          </div>
        ) : (
          <main className="flex-1 p-4 lg:p-6 pb-20 lg:pb-6">
            {children}
          </main>
        )}
      </div>

      {/* Mobile bottom tabs */}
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
