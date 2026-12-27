// lib/features.ts
// Feature switches from Settings → Features. Safe to import in client and server code.
export type FeatureKey = 'attendance' | 'exams' | 'fees' | 'timetable' | 'resources' | 'announcements'

export const FEATURE_LABELS: Record<FeatureKey, string> = {
  attendance: 'Attendance', exams: 'Exams & Results', fees: 'Fees',
  timetable: 'Timetable', resources: 'Resources', announcements: 'Announcements',
}

type FeatureColumns = Partial<Record<`feature_${FeatureKey}`, boolean | null>>

/** The feature_* columns are the only source of truth. A feature is on unless switched off. */
export function isFeatureOn(config: FeatureColumns | null | undefined, key: FeatureKey): boolean {
  return config?.[`feature_${key}`] !== false
}

/** Which feature a dashboard page belongs to, or null if it is always available. */
export function featureForPath(pathname: string): FeatureKey | null {
  const section = pathname.match(/^\/(?:dashboard\/(?:admin|student)|admin)\/([^/]+)/)?.[1]
  return section && section in FEATURE_LABELS ? (section as FeatureKey) : null
}
