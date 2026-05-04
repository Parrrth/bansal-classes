'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useGlobalConfig } from '@/context/GlobalConfigContext'

export default function RootPage() {
  const { user, loading } = useGlobalConfig()
  const router = useRouter()

  useEffect(() => {
    if (loading) return

    if (!user) {
      router.replace('/login')
      return
    }

    switch (user.role) {
      case 'admin':
        router.replace('/dashboard/admin')
        break
      case 'student':
        router.replace('/dashboard/student')
        break
      case 'faculty':
        router.replace('/dashboard/admin')
        break
      case 'accountant':
        router.replace('/dashboard/admin/fees')
        break
      default:
        router.replace('/login')
    }
  }, [user, loading, router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-8 h-8 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}