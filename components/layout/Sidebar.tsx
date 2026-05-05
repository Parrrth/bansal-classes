// components/layout/Sidebar.tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export type NavItem = {
  href: string
  label: string
  icon: string
}

type SidebarProps = {
  instituteName: string
  logoUrl?: string | null
  adminName: string
  role?: string
  navItems: NavItem[]
  isOpen: boolean
  onClose: () => void
  onSignOut: () => void
  signingOut?: boolean
}

export default function Sidebar({
  instituteName,
  logoUrl,
  adminName,
  role = 'Administrator',
  navItems,
  isOpen,
  onClose,
  onSignOut,
  signingOut = false,
}: SidebarProps) {
  const pathname = usePathname()

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-20 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside className={`
        fixed lg:static inset-y-0 left-0 z-30
        w-64 bg-white border-r border-gray-200
        flex flex-col
        transform transition-transform duration-200 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-gray-100 flex-shrink-0">
          {logoUrl ? (
            <img src={logoUrl} alt={instituteName} className="h-8 w-auto object-contain" />
          ) : (
            <div className="h-8 w-8 rounded-lg bg-blue-700 flex items-center justify-center
                            text-white text-sm font-bold flex-shrink-0">
              {instituteName?.charAt(0) ?? 'B'}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900 truncate">{instituteName}</p>
            <p className="text-xs text-gray-400 capitalize">{role} Portal</p>
          </div>
        </div>

        {/* Nav links */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {navItems.map(item => {
            const isActive = item.href === '/dashboard/admin' || item.href === '/dashboard/student'
              ? pathname === item.href
              : pathname.startsWith(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                  transition-colors duration-150
                  ${isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }
                `}
              >
                <span className="text-base w-5 text-center flex-shrink-0">{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </Link>
            )
          })}
        </nav>

        {/* User + sign out */}
        <div className="px-4 py-4 border-t border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3 mb-3">
            <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center
                            text-blue-700 text-xs font-semibold flex-shrink-0">
              {adminName?.charAt(0)?.toUpperCase() ?? '?'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{adminName}</p>
              <p className="text-xs text-gray-400 capitalize">{role}</p>
            </div>
          </div>
          <button
            onClick={onSignOut}
            disabled={signingOut}
            className="w-full text-left px-3 py-2 rounded-lg text-sm text-red-600
                       hover:bg-red-50 transition-colors disabled:opacity-50"
          >
            {signingOut ? 'Signing out…' : '→ Sign out'}
          </button>
        </div>
      </aside>
    </>
  )
}