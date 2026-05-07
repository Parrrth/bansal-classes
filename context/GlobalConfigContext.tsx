'use client'

import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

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
  role: 'admin' | 'student' | 'faculty' | 'accountant'
  force_password_reset?: boolean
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
  const [user, setUser]     = useState<AppUser | null>(null)
  const [loading, setLoading] = useState(true)
  // Once init() finishes, never go back to loading=true
  const initDone = useRef(false)

  const loadConfig = useCallback(async () => {
    const { data } = await supabase
      .from('tenant_settings')
      .select('*')
      .maybeSingle()

    if (data) {
      setConfig({
        name:                  data.name ?? 'Institute',
        slug:                  data.slug ?? null,
        logo_url:              data.logo_url ?? null,
        address:               data.address ?? null,
        phone:                 data.phone ?? null,
        email:                 data.email ?? null,
        website:               data.website ?? null,
        footer_text:           data.footer_text ?? null,
        academic_year:         data.academic_year ?? null,
        timezone:              data.timezone ?? 'Asia/Kolkata',
        primary_color:         data.primary_color ?? '#01696f',
        feature_timetable:     data.feature_timetable ?? true,
        feature_exams:         data.feature_exams ?? true,
        feature_resources:     data.feature_resources ?? true,
        feature_announcements: data.feature_announcements ?? true,
      })
    }
  }, [])

  const loadUser = useCallback(async () => {
    const { data: { user: authUser } } = await supabase.auth.getUser()
    if (!authUser) { setUser(null); return }

    const uid = authUser.id

    const { data: adminRow } = await supabase
      .from('admins')
      .select('id, auth_user_id, name')
      .eq('auth_user_id', uid)
      .maybeSingle()

    if (adminRow) {
      setUser({ id: adminRow.id, auth_user_id: adminRow.auth_user_id, name: adminRow.name, role: 'admin' })
      return
    }

    const { data: studentRow } = await supabase
      .from('students')
      .select('id, auth_user_id, name, force_password_reset')
      .eq('auth_user_id', uid)
      .maybeSingle()

    if (studentRow) {
      setUser({
        id: studentRow.id,
        auth_user_id: studentRow.auth_user_id,
        name: studentRow.name,
        role: 'student',
        force_password_reset: studentRow.force_password_reset ?? false,
      })
      return
    }

    setUser(null)
  }, [])

  const refreshConfig = useCallback(async () => {
    await loadConfig()
  }, [loadConfig])

  useEffect(() => {
    const init = async () => {
      const authTimeout = new Promise<void>((resolve) => setTimeout(resolve, 3000))
      await Promise.all([
        loadConfig(),
        Promise.race([loadUser(), authTimeout]),
      ])
      initDone.current = true
      setLoading(false)
    }
    init()

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event: string) => {
      if (event === 'SIGNED_IN') {
        await loadUser()
        // Make sure loading is cleared even if init raced
        if (initDone.current) setLoading(false)
      }
      if (event === 'SIGNED_OUT') {
        setUser(null)
        window.location.href = '/login'
      }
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
