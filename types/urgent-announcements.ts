// types/urgent-announcements.ts
// Shared TypeScript types for the urgent_announcements system.

export type AnnouncementSeverity = 'info' | 'warning' | 'critical'
export type AnnouncementTarget   = 'all' | 'public' | 'students'

export interface UrgentAnnouncement {
  id:            string
  title:         string
  body:          string
  severity:      AnnouncementSeverity
  target:        AnnouncementTarget
  is_active:     boolean
  is_dismissible: boolean
  expires_at:    string | null
  created_by:    string | null
  created_at:    string
  updated_at:    string
}

export type UrgentAnnouncementInsert = Omit<UrgentAnnouncement,
  'id' | 'created_at' | 'updated_at' | 'created_by'>

export type UrgentAnnouncementPatch = Partial<UrgentAnnouncementInsert>
