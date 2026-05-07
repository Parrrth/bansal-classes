// app/dashboard/page.tsx
// Middleware already guards this route. This server component just does a fast
// role-based redirect using the correct admins/students tables (NOT users table).
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export default async function DashboardRootPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  // Check admins table first
  const { data: adminRow } = await supabase
    .from('admins')
    .select('id')
    .eq('auth_user_id', user!.id)
    .maybeSingle()

  if (adminRow) redirect('/dashboard/admin')

  // Check students table
  const { data: studentRow } = await supabase
    .from('students')
    .select('id')
    .eq('auth_user_id', user!.id)
    .maybeSingle()

  if (studentRow) redirect('/dashboard/student')

  // Unknown role — back to login
  redirect('/login')
}
