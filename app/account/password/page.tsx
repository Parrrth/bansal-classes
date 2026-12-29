// app/account/password/page.tsx
// Where an admin changes their own password. Outside the admin layouts, because an admin with a
// temporary password may open nothing else. proxy.ts sends students to their own page.
import { redirect } from 'next/navigation'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getPublicConfig } from '@/lib/tenantConfig'
import ChangePasswordForm from '@/components/ChangePasswordForm'

export default async function AdminPasswordPage() {
  const { data: { user } } = await (await createClient()).auth.getUser()
  if (!user) redirect('/portal?tab=admin')
  const { data: admin } = await createServiceClient()
    .from('admins').select('must_change_password').eq('auth_user_id', user.id).maybeSingle()
  if (!admin) redirect('/portal?tab=admin')
  const config = await getPublicConfig()

  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 bg-gray-50 px-4 py-12">
      <ChangePasswordForm accent={typeof config?.primary_color === 'string' ? config.primary_color : '#0f766e'} temporary={admin.must_change_password}
        opens="the admin panel" next="/dashboard/admin" />
      {!admin.must_change_password && (
        <a href="/dashboard/admin" className="text-sm font-medium text-teal-700 hover:underline">Back to dashboard</a>
      )}
    </main>
  )
}
