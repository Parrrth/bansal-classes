// app/portal/page.tsx
// M-6: Portal login should never be indexed by search engines.
import type { Metadata } from 'next'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import PortalPageClient from './_client'

export const metadata: Metadata = {
  title: 'Login',
  robots: { index: false, follow: false },
}

/** Which kind of account this browser is signed in with, so the form can say it will be replaced. */
async function signedInAs(): Promise<'admin' | 'student' | null> {
  const { data: { user } } = await (await createClient()).auth.getUser()
  if (!user) return null
  const service = createServiceClient()
  const { data: admin } = await service.from('admins').select('is_active').eq('auth_user_id', user.id).maybeSingle()
  if (admin?.is_active) return 'admin'
  const { data: student } = await service.from('students')
    .select('account_status, is_login_enabled').eq('auth_user_id', user.id).maybeSingle()
  return student?.account_status === 'ACTIVE' && student.is_login_enabled ? 'student' : null
}

export default async function PortalPage() {
  return <PortalPageClient signedInAs={await signedInAs()} />
}
