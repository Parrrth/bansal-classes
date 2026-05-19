// app/login/page.tsx
// Simple redirect — /login goes to /portal
import { redirect } from 'next/navigation'

export default function LoginPage() {
  redirect('/portal')
}