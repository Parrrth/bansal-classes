// app/api/public/open-batches/route.ts
// Public — no auth. Returns batches currently open for admissions.
// Uses the admission_open_batches VIEW which filters by:
//   - is_active = true
//   - admissions_open = true
//   - admission_start_date <= today (if set)
//   - admission_end_date >= today (if set)
// Also checks global show_admission_form flag from tenant_settings.

import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    // 1. Check global admission gate flags
    const { data: settings, error: sErr } = await supabase
      .from('tenant_settings')
      .select('admission_open, show_admission_form, admission_closed_message')
      // Oldest tenant owns the public site; without limit(1) this errors once a second institute exists
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle()

    if (sErr || !settings) {
      return NextResponse.json({ admissionOpen: false, showForm: false, closedMessage: null, batches: [] })
    }

    // 2. If form is hidden or admissions closed globally — return gate flags only
    if (!settings.show_admission_form || !settings.admission_open) {
      return NextResponse.json({
        admissionOpen: settings.admission_open ?? false,
        showForm: settings.show_admission_form ?? false,
        closedMessage: settings.admission_closed_message ?? 'Admissions are currently closed. Please check back later.',
        batches: [],
      })
    }

    // 3. Query the view — returns only batches passing all per-batch admission gates
    const { data: batches, error: bErr } = await supabase
      .from('admission_open_batches')
      .select('id, name, academic_year, capacity, seats_left, admission_notes, allow_waitlist')
      .order('name', { ascending: true })

    if (bErr) {
      console.error('[open-batches] view fetch error:', bErr)
      return NextResponse.json({ admissionOpen: true, showForm: true, closedMessage: null, batches: [] })
    }

    return NextResponse.json({
      admissionOpen: true,
      showForm: true,
      closedMessage: null,
      batches: batches ?? [],
    })
  } catch (err) {
    console.error('[open-batches] unexpected error:', err)
    return NextResponse.json({ admissionOpen: false, showForm: false, closedMessage: null, batches: [] })
  }
}
