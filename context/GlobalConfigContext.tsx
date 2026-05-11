'use client'

import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

export type TenantConfig = {
  id: string
  // Tab 1 — Identity
  name: string
  slug: string | null
  logo_url: string | null
  favicon_url: string | null
  tagline: string | null
  about_text: string | null
  // Tab 1 — Contact
  address: string | null
  phone: string | null
  email: string | null
  website: string | null
  footer_text: string | null
  // Tab 1 — Social
  instagram_url: string | null
  youtube_url: string | null
  facebook_url: string | null
  whatsapp_number: string | null
  // Tab 2 — Branding
  primary_color: string
  secondary_color: string
  custom_css: string | null
  // Tab 3 — Student Portal
  student_login_message: string | null
  student_portal_notice: string | null
  marquee_text: string | null
  marquee_enabled: boolean
  admission_open: boolean
  admission_form_url: string | null
  results_visibility: string
  // Tab 4 — Landing Page
  landing_page_enabled: boolean
  landing_hero_title: string | null
  landing_hero_subtitle: string | null
  landing_hero_cta_text: string | null
  landing_features_json: unknown[]
  testimonials_json: unknown[]
  // Tab 5 — Academic
  academic_year: string | null
  timezone: string
  working_days: string[]
  fee_currency: string
  fee_currency_symbol: string
  allow_student_self_register: boolean
  // Tab 6 — Feature Flags
  feature_timetable: boolean
  feature_exams: boolean
  feature_resources: boolean
  feature_announcements: boolean
  feature_attendance: boolean
  feature_fees: boolean
  // Tab 7 — System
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

  // ── CSS variables ────────────────────────────────────────────────────────
  document.documentElement.style.setProperty('--primary',   data.primary_color)
  document.documentElement.style.setProperty('--secondary', data.secondary_color)

  // ── Page title ───────────────────────────────────────────────────────────
  if (data.name) document.title = data.name

  // ── Favicon ──────────────────────────────────────────────────────────────
  if (data.favicon_url) {
    let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.href = data.favicon_url
  }

  // ── Custom CSS injection ─────────────────────────────────────────────────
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
  return {
    timetable:     data.feature_timetable,
    exams:         data.feature_exams,
    resources:     data.feature_resources,
    announcements: data.feature_announcements,
    attendance:    data.feature_attendance,
    fees:          data.feature_fees,
  }
}

export function GlobalConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig]               = useState<TenantConfig | null>(null)
  const [featureFlags, setFeatureFlags]   = useState<FeatureFlags>(DEFAULT_FLAGS)
  const [user, setUser]                   = useState<AppUser | null>(null)
  const [loading, setLoading]             = useState(true)
  const initDone                          = useRef(false)

  const loadConfig = useCallback(async () => {
    const { data } = await supabase
      .from('tenant_settings')
      .select('*')
      .maybeSingle()

    if (data) {
      const cfg: TenantConfig = {
        id: data.id,
        // Identity
        name:         data.name         ?? 'Institute',
        slug:         data.slug         ?? null,
        logo_url:     data.logo_url     ?? null,
        favicon_url:  data.favicon_url  ?? null,
        tagline:      data.tagline      ?? null,
        about_text:   data.about_text   ?? null,
        // Contact
        address:      data.address      ?? null,
        phone:        data.phone        ?? null,
        email:        data.email        ?? null,
        website:      data.website      ?? null,
        footer_text:  data.footer_text  ?? null,
        // Social
        instagram_url:   data.instagram_url   ?? null,
        youtube_url:     data.youtube_url      ?? null,
        facebook_url:    data.facebook_url     ?? null,
        whatsapp_number: data.whatsapp_number  ?? null,
        // Branding
        primary_color:   data.primary_color   ?? '#01696f',
        secondary_color: data.secondary_color ?? '#059669',
        custom_css:      data.custom_css      ?? null,
        // Student Portal
        student_login_message:    data.student_login_message    ?? null,
        student_portal_notice:    data.student_portal_notice    ?? null,
        marquee_text:             data.marquee_text             ?? null,
        marquee_enabled:          data.marquee_enabled          ?? false,
        admission_open:           data.admission_open           ?? false,
        admission_form_url:       data.admission_form_url       ?? null,
        results_visibility:       data.results_visibility       ?? 'students-only',
        // Landing
        landing_page_enabled:     data.landing_page_enabled     ?? true,
        landing_hero_title:       data.landing_hero_title       ?? null,
        landing_hero_subtitle:    data.landing_hero_subtitle    ?? null,
        landing_hero_cta_text:    data.landing_hero_cta_text    ?? null,
        landing_features_json:    Array.isArray(data.landing_features_json) ? data.landing_features_json : [],
        testimonials_json:        Array.isArray(data.testimonials_json)     ? data.testimonials_json     : [],
        // Academic
        academic_year:               data.academic_year               ?? null,
        timezone:                    data.timezone                    ?? 'Asia/Kolkata',
        working_days:                data.working_days                ?? ['Mon','Tue','Wed','Thu','Fri','Sat'],
        fee_currency:                data.fee_currency                ?? 'INR',
        fee_currency_symbol:         data.fee_currency_symbol         ?? '\u20b9',
        allow_student_self_register: data.allow_student_self_register ?? false,
        // Feature Flags
        feature_timetable:     data.feature_timetable     ?? true,
        feature_exams:         data.feature_exams          ?? true,
        feature_resources:     data.feature_resources      ?? true,
        feature_announcements: data.feature_announcements  ?? true,
        feature_attendance:    data.feature_attendance     ?? true,
        feature_fees:          data.feature_fees           ?? true,
        // System
        maintenance_mode:    data.maintenance_mode    ?? false,
        maintenance_message: data.maintenance_message ?? null,
      }
      setConfig(cfg)
      setFeatureFlags(buildFeatureFlags(cfg))
      applyBranding(cfg)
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
        id:                  studentRow.id,
        auth_user_id:        studentRow.auth_user_id,
        name:                studentRow.name,
        role:                'student',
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
        window.location.href = '/login'
      }
    })

    return () => { authListener.subscription.unsubscribe() }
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
