'use client'

import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type TenantConfig = {
  name: string
  slug: string | null
  logo_url: string | null
  address: string | null
  phone: string | null
  email: string | null
  website: string | null
  footer_text: string | null
  academic_year: string | null
  timezone: string
  primary_color: string
  feature_timetable: boolean
  feature_exams: boolean
  feature_resources: boolean
  feature_announcements: boolean
}

type AppUser = {
  id: string
  auth_user_id: string
  name: string | null
  email: string | null
  role: string
  force_password_reset: boolean
  is_temp_password: boolean
}

type GlobalConfigContextType = {
  config: TenantConfig | null
  user: AppUser | null
  loading: boolean
  refreshConfig: () => Promise<void>
}

const GlobalConfigContext = createContext<GlobalConfigContextType>({
  config: null,
  user: null,
  loading: true,
  refreshConfig: async () => {},
})

export function GlobalConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<TenantConfig | null>(null)
  const [user, setUser] = useState<AppUser | null>(null)
  const [loading, setLoading] = useState(true)

  const loadConfig = useCallback(async () => {
    const { data } = await supabase
      .from('tenant_settings')
      .select('*')
      .single()

    if (data) {
      setConfig({
        name: data.name ?? 'Institute',
        slug: data.slug ?? null,
        logo_url: data.logo_url ?? null,
        address: data.address ?? null,
        phone: data.phone ?? null,
        email: data.email ?? null,
        website: data.website ?? null,
        footer_text: data.footer_text ?? null,
        academic_year: data.academic_year ?? null,
        timezone: data.timezone ?? 'Asia/Kolkata',
        primary_color: data.primary_color ?? '#01696f',
        feature_timetable: data.feature_timetable ?? true,
        feature_exams: data.feature_exams ?? true,
        feature_resources: data.feature_resources ?? true,
        feature_announcements: data.feature_announcements ?? true,
      })
    }
  }, [])

  const loadUser = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user) { setUser(null); return }

    const { data } = await supabase
      .from('users')
      .select('id, auth_user_id, name, email, role, force_password_reset, is_temp_password')
      .eq('auth_user_id', session.user.id)
      .single()

    if (data) setUser(data as AppUser)
  }, [])

  const refreshConfig = useCallback(async () => {
    await loadConfig()
  }, [loadConfig])

  useEffect(() => {
    const init = async () => {
      await Promise.all([loadConfig(), loadUser()])
      setLoading(false)
    }
    init()

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event) => {
      if (event === 'SIGNED_IN') await loadUser()
      if (event === 'SIGNED_OUT') setUser(null)
    })

    return () => { authListener.subscription.unsubscribe() }
  }, [loadConfig, loadUser])

  return (
    <GlobalConfigContext.Provider value={{ config, user, loading, refreshConfig }}>
      {children}
    </GlobalConfigContext.Provider>
  )
}

export function useGlobalConfig() {
  return useContext(GlobalConfigContext)
}