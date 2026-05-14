// app/login/page.tsx
// Step 8 — redirect to unified /portal?tab=admin
// Keeps old URLs working (bookmarks, middleware rules, etc.)
import { redirect } from 'next/navigation'

export default function OldAdminLoginPage() {
  redirect('/portal?tab=admin')
}
