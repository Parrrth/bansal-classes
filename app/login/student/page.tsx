import { permanentRedirect } from 'next/navigation'
export const dynamic = 'force-dynamic'
export default function OldStudentLoginPage() { permanentRedirect('/portal?tab=student') }
