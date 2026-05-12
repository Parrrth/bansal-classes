// Shared TypeScript types for tenant settings across the app

export type ResultsVisibility = 'students-only' | 'public' | 'disabled'

export type LandingFeature = {
  id: string
  icon: string
  title: string
  description: string
}

export type Testimonial = {
  id: string
  name: string
  batch: string
  text: string
  avatar_url?: string
}

export type SettingsTab =
  | 'identity'
  | 'branding'
  | 'student-portal'
  | 'contact'
  | 'academic'
  | 'features'
  | 'system'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'
