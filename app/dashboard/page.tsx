// app/dashboard/page.tsx
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export default async function DashboardRootPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: userRow } = await supabase
    .from('users')
    .select('role')
    .eq('auth_user_id', user.id)
    .single()

  if (!userRow) {
    redirect('/login')
  }

  if (userRow.role === 'admin') {
    redirect('/dashboard/admin')
  }

  if (userRow.role === 'student') {
    redirect('/dashboard/student')
  }

  // Unknown role
  redirect('/login')
}