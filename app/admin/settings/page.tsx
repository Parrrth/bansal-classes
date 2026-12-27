// The settings screen lives in the dashboard. This address is kept for old links.
import { redirect } from 'next/navigation'
export default function OldSettingsPage() { redirect('/dashboard/admin/settings') }
