// app/api/public/open-batches/route.ts
// Public — no auth. Returns the list of batches currently open for admissions.
// Used by AdmissionEnquiryForm to populate the batch dropdown dynamically.
//
// Logic:
//  1. Read tenant_settings.admission_open_batches (array of batch IDs)
//  2. If the array is empty → return ALL active batches (admin hasn't restricted)
//  3. If the array has IDs → return only those batches
//  4. Also return admission_note and whether deadline has passed

import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    // 1. Fetch admission settings
    const { data: settings, error: sErr } = await supabase
      .from('tenant_settings')
      .select('admission_open, admission_open_batches, admission_deadline, admission_note')
      .single()

    if (sErr || !settings) {
      return NextResponse.json({ batches: [], note: null, deadlinePassed: false })
    }

    // 2. Check if deadline has passed
    let deadlinePassed = false
    if (settings.admission_deadline) {
      const deadline = new Date(settings.admission_deadline)
      deadline.setHours(23, 59, 59, 999)
      deadlinePassed = new Date() > deadline
    }

    // 3. If admissions closed or deadline passed, return empty
    if (!settings.admission_open || deadlinePassed) {
      return NextResponse.json({ batches: [], note: settings.admission_note || null, deadlinePassed })
    }

    // 4. Determine which batch IDs to fetch
    const openIds: string[] = Array.isArray(settings.admission_open_batches)
      ? settings.admission_open_batches
      : []

    let query = supabase
      .from('batches')
      .select('id, name, description')
      .order('name', { ascending: true })

    if (openIds.length > 0) {
      query = query.in('id', openIds)
    }
    // if openIds is empty → no filter → all batches returned

    const { data: batches, error: bErr } = await query

    if (bErr) {
      console.error('[open-batches] batches fetch error:', bErr)
      return NextResponse.json({ batches: [], note: null, deadlinePassed: false })
    }

    return NextResponse.json({
      batches: batches ?? [],
      note: settings.admission_note || null,
      deadlinePassed,
    })
  } catch (err) {
    console.error('[open-batches] unexpected error:', err)
    return NextResponse.json({ batches: [], note: null, deadlinePassed: false })
  }
}
