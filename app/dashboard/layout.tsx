'use client'

import { useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Sidebar from '@/components/layout/Sidebar'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useGlobalConfig()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (loading) return
    if (!user) { router.replace('/login'); return }

    // Force password reset — but don't redirect if already on that page
    if (
      user.force_password_reset &&
      !pathname.includes('/change-password')
    ) {
      router.replace('/dashboard/student/change-password')
    }
  }, [user, loading, pathname, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <main className="flex-1 overflow-y-auto min-w-0">
        {children}
      </main>
    </div>
  )
}