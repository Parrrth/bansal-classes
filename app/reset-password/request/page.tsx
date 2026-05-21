// app/reset-password/request/page.tsx
// Step 1 of the forgot-password flow: student enters their email
// and we send a Supabase recovery link. Step 2 is /reset-password (set new password).
import type { Metadata } from 'next'
import ResetRequestClient from './_client'

export const metadata: Metadata = {
  title: 'Forgot Password',
  robots: { index: false, follow: false },
}

export default function ResetRequestPage() {
  return <ResetRequestClient />
}
