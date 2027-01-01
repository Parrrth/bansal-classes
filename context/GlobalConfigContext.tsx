'use client'

import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { brandVariables, safeCss } from '@/lib/branding'
import { isFeatureOn } from '@/lib/features'

const supabase = createClient()

// ── TenantConfig ─────────────────────────────────────────────────────────────
// Single source of truth for all fields returned by /api/config.
// Keep in sync with: lib/tenantConfig.ts SAFE_FIELDS array.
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
  show_admission_form: boolean | null
  admission_closed_message: string | null
  results_visibility: string
  // Landing Page
  landing_page_enabled: boolean
  landing_hero_title: string | null
  landing_hero_subtitle: string | null
  landing_features_json: unknown[]
  testimonials_json: unknown[]
  // Academic
  academic_year: string | null
  timezone: string
  working_days: string[]
  fee_currency: string
  fee_currency_symbol: string
  date_format: string | null
  language: string | null
  // Feature switches
  feature_timetable: boolean
  feature_exams: boolean
  feature_resources: boolean
  feature_announcements: boolean
  feature_attendance: boolean
  feature_fees: boolean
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

/** Applies branding, favicon and custom CSS from saved settings to the live page. */
function applyBranding(data: TenantConfig) {
  if (typeof document === 'undefined') return

  const root = document.documentElement
  const vars = brandVariables(data)
  for (const [name, value] of Object.entries(vars)) {
    if (value) root.style.setProperty(name, value)
    else root.style.removeProperty(name)
  }
  root.toggleAttribute('data-brand-text', !!vars['--brand-text'])
  root.toggleAttribute('data-brand-bg', !!vars['--brand-bg'])

  if (data.favicon_url) {
    let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.href = data.favicon_url
  }

  const style = document.getElementById('tenant-custom-css')
  if (style) style.textContent = safeCss(data.custom_css)
}

function buildFeatureFlags(data: TenantConfig): FeatureFlags {
  return {
    timetable:     isFeatureOn(data, 'timetable'),
    exams:         isFeatureOn(data, 'exams'),
    resources:     isFeatureOn(data, 'resources'),
    announcements: isFeatureOn(data, 'announcements'),
    attendance:    isFeatureOn(data, 'attendance'),
    fees:          isFeatureOn(data, 'fees'),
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

/** initialConfig: the public site's settings, read on the server so the first paint is already correct. */
export function GlobalConfigProvider({ children, initialConfig = null }: { children: React.ReactNode; initialConfig?: TenantConfig | null }) {
  const [config, setConfig]             = useState<TenantConfig | null>(initialConfig)
  const [featureFlags, setFeatureFlags] = useState<FeatureFlags>(initialConfig ? buildFeatureFlags(initialConfig) : DEFAULT_FLAGS)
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
        // The settings may now come from a different institute
        await Promise.all([loadConfig(), loadUser()])
        if (initDone.current) setLoading(false)
      }
      if (event === 'SIGNED_OUT') {
        setUser(null)
        // A refused login signs out on the login page itself. Reloading it would wipe the reason.
        if (window.location.pathname === '/portal') await loadConfig()
        else window.location.href = '/portal'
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
