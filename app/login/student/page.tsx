// app/login/student/page.tsx
// Step 8 — redirect to unified /portal?tab=student
import { redirect } from 'next/navigation'

export default function OldStudentLoginPage() {
  redirect('/portal?tab=student')
}
