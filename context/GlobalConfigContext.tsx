'use client'

import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

// ── TenantConfig ─────────────────────────────────────────────────────────────
// Single source of truth for all fields returned by /api/config.
// Keep in sync with: app/api/config/route.ts SAFE_FIELDS array.
export type TenantConfig = {
  id: string
  // Identity
  name: string
  slug: string | null
  logo_url: string | null
  favicon_url: string | null
  tagline: string | null
  about_text: string | null
  // Contact
  address: string | null
  phone: string | null
  email: string | null
  website: string | null
  footer_text: string | null
  contact_phone: string | null
  contact_email: string | null
  // Social
  instagram_url: string | null
  youtube_url: string | null
  facebook_url: string | null
  whatsapp_number: string | null
  social_links: Record<string, string> | null
  // Branding
  primary_color: string
  secondary_color: string
  accent_color: string | null
  text_color: string | null
  background_color: string | null
  custom_css: string | null
  // SEO / OG
  seo_title: string | null
  seo_description: string | null
  og_image_url: string | null
  // Student Portal
  student_login_message: string | null
  student_portal_notice: string | null
  marquee_text: string | null
  marquee_enabled: boolean
  admission_open: boolean
  admission_form_url: string | null
  results_visibility: string
  // Landing Page
  landing_page_enabled: boolean
  landing_hero_title: string | null
  landing_hero_subtitle: string | null
  landing_hero_cta_text: string | null
  landing_features_json: unknown[]
  testimonials_json: unknown[]
  // Academic
  academic_year: string | null
  timezone: string
  working_days: string[]
  fee_currency: string
  fee_currency_symbol: string
  allow_student_self_register: boolean
  date_format: string | null
  // Feature Flags (individual boolean cols — legacy)
  feature_timetable: boolean
  feature_exams: boolean
  feature_resources: boolean
  feature_announcements: boolean
  feature_attendance: boolean
  feature_fees: boolean
  // Feature Flags (JSONB — new unified col)
  feature_flags: Record<string, boolean> | null
  // Onboarding
  onboarding_completed: boolean
  onboarding_step: number
  // System
  maintenance_mode: boolean
  maintenance_message: string | null
}

export type FeatureFlags = {
  timetable: boolean
  exams: boolean
  resources: boolean
  announcements: boolean
  attendance: boolean
  fees: boolean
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
  featureFlags: FeatureFlags
  user: AppUser | null
  loading: boolean
  refreshConfig: () => Promise<void>
}

const DEFAULT_FLAGS: FeatureFlags = {
  timetable:     true,
  exams:         true,
  resources:     true,
  announcements: true,
  attendance:    true,
  fees:          true,
}

const GlobalConfigContext = createContext<GlobalConfigContextType>({
  config: null,
  featureFlags: DEFAULT_FLAGS,
  user: null,
  loading: true,
  refreshConfig: async () => {},
})

let customStyleEl: HTMLStyleElement | null = null

/** Applies branding, favicon, title, and custom CSS from saved settings to the live DOM. */
function applyBranding(data: TenantConfig) {
  if (typeof document === 'undefined') return

  document.documentElement.style.setProperty('--primary',   data.primary_color)
  document.documentElement.style.setProperty('--secondary', data.secondary_color)
  if (data.accent_color) {
    document.documentElement.style.setProperty('--accent', data.accent_color)
  }

  if (data.name) document.title = data.name

  if (data.favicon_url) {
    let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.href = data.favicon_url
  }

  if (data.custom_css) {
    if (!customStyleEl) {
      customStyleEl = document.createElement('style')
      customStyleEl.id = 'tenant-custom-css'
      document.head.appendChild(customStyleEl)
    }
    customStyleEl.textContent = data.custom_css
  } else if (customStyleEl) {
    customStyleEl.textContent = ''
  }
}

function buildFeatureFlags(data: TenantConfig): FeatureFlags {
  // Prefer unified feature_flags JSONB if present, fall back to individual boolean cols
  const ff = data.feature_flags
  return {
    timetable:     ff?.timetable     ?? data.feature_timetable,
    exams:         ff?.exams         ?? data.feature_exams,
    resources:     ff?.resources     ?? data.feature_resources,
    announcements: ff?.announcements ?? data.feature_announcements,
    attendance:    ff?.attendance    ?? data.feature_attendance,
    fees:          ff?.fees          ?? data.feature_fees,
  }
}

/**
 * Fetch config via the public API route (/api/config) so that ALL users
 * (admin, student, unauthenticated) can load branding without hitting
 * tenant_settings directly — avoiding the RLS "new row violates policy" error.
 */
async function fetchConfig(): Promise<TenantConfig | null> {
  try {
    const res = await fetch('/api/config', { cache: 'no-store' })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

export function GlobalConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig]             = useState<TenantConfig | null>(null)
  const [featureFlags, setFeatureFlags] = useState<FeatureFlags>(DEFAULT_FLAGS)
  const [user, setUser]                 = useState<AppUser | null>(null)
  const [loading, setLoading]           = useState(true)
  const initDone                        = useRef(false)

  const loadConfig = useCallback(async () => {
    const data = await fetchConfig()
    if (data) {
      setConfig(data)
      setFeatureFlags(buildFeatureFlags(data))
      applyBranding(data)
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
        id:                   studentRow.id,
        auth_user_id:         studentRow.auth_user_id,
        name:                 studentRow.name,
        role:                 'student',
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
        if (initDone.current) setLoading(false)
      }
      if (event === 'SIGNED_OUT') {
        setUser(null)
        window.location.href = '/portal'
      }
    })

    // ── Realtime: sync feature flag + settings changes to all connected clients
    // When an admin saves settings, students see the change instantly without a refresh.
    const realtimeChannel = supabase
      .channel('tenant_settings_changes')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'tenant_settings' },
        async () => {
          // Re-fetch via /api/config so we stay behind the safe-fields whitelist
          await loadConfig()
        }
      )
      .subscribe()

    return () => {
      authListener.subscription.unsubscribe()
      supabase.removeChannel(realtimeChannel)
    }
  }, [loadConfig, loadUser])

  return (
    <GlobalConfigContext.Provider value={{ config, featureFlags, user, loading, refreshConfig }}>
      {children}
    </GlobalConfigContext.Provider>
  )
}

export function useGlobalConfig() {
  return useContext(GlobalConfigContext)
}
