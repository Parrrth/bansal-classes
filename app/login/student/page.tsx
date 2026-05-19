// app/login/student/page.tsx
// Permanent redirect → /portal?tab=student
// Keeps old bookmarks, middleware rules, and any external links working.
import { permanentRedirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default function OldStudentLoginStudentPage() {
  permanentRedirect('/portal?tab=student')
}
