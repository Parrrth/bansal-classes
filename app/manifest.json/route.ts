// GET /manifest.json — app name, colour and icon of the institute being visited, for "Add to home screen".
import { NextResponse } from 'next/server'
import { getPublicConfig } from '@/lib/tenantConfig'

export const dynamic = 'force-dynamic'

const DEFAULT_ICONS = [
  { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
  { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
]

export async function GET() {
  const c = await getPublicConfig().catch(err => {
    console.error('[manifest]', err)
    return {} as Record<string, unknown>
  })
  const text = (v: unknown) => (typeof v === 'string' && v.trim()) || undefined
  const name = text(c.name) ?? 'Institute Portal'
  const logo = text(c.logo_url)

  return NextResponse.json({
    name,
    short_name: name.length > 12 ? name.split(/\s+/)[0] : name,
    description: text(c.tagline) ?? 'Student portal, attendance, exams, fees and more.',
    start_url: '/portal',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    theme_color: text(c.primary_color) ?? '#01696f',
    background_color: '#ffffff',
    lang: 'en-IN',
    categories: ['education'],
    icons: logo ? [{ src: logo, sizes: 'any' }] : DEFAULT_ICONS,
    shortcuts: [
      { name: 'Student Portal', short_name: 'Portal', description: 'Log in to your student account', url: '/portal' },
      { name: 'My Attendance', short_name: 'Attendance', description: 'View your attendance record', url: '/dashboard/student/attendance' },
      { name: 'Exam Results', short_name: 'Results', description: 'Check your latest exam scores', url: '/dashboard/student/exams' },
    ],
  }, { headers: { 'Content-Type': 'application/manifest+json' } })
}
