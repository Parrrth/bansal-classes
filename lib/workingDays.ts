// lib/workingDays.ts
// Working days from Settings → Academic. Older rows store "Mon", newer ones "Monday".
export const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** Full day names in week order. Nothing usable saved means every day is a working day. */
export function workingDays(saved: unknown): string[] {
  const chosen = new Set((Array.isArray(saved) ? saved : []).map(d => String(d).trim().slice(0, 3).toLowerCase()))
  const days = WEEK_DAYS.filter(d => chosen.has(d.slice(0, 3).toLowerCase()))
  return days.length > 0 ? days : WEEK_DAYS
}

/** Day name for a YYYY-MM-DD date, independent of the reader's time zone. */
export function dayName(date: string): string {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay()
  return WEEK_DAYS[(day + 6) % 7]
}
