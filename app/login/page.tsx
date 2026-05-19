// app/login/page.tsx
// Permanent redirect → /portal?tab=admin
// Keeps old bookmarks, middleware rules, and any external links working.
import { permanentRedirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default function OldAdminLoginPage() {
  permanentRedirect('/portal?tab=admin')
}
