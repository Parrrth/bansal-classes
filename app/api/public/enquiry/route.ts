// app/api/public/enquiry/route.ts
// Public endpoint — no auth required. Accepts admission enquiry form submissions.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getPublicTenantId } from '@/lib/publicTenant'
import { admissionsOpen } from '@/lib/tenantConfig'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { name, phone, email, batch_id, batch_name, message } = body

    if (!name?.trim() || !phone?.trim()) {
      return NextResponse.json({ error: 'Name and phone are required.' }, { status: 400 })
    }
    if (!/^[\d\s\+\-\(\)]{7,15}$/.test(phone.trim())) {
      return NextResponse.json({ error: 'Please enter a valid phone number.' }, { status: 400 })
    }

    // enquiries.tenant_id is NOT NULL, and the admin inbox filters on it.
    const tenantId = await getPublicTenantId(supabase)
    const { data: settings } = tenantId
      ? await supabase.from('tenant_settings').select('*').eq('id', tenantId).maybeSingle()
      : { data: null }
    if (settings && !admissionsOpen(settings)) {
      return NextResponse.json({ error: settings.admission_closed_message || 'Admissions are currently closed.' }, { status: 409 })
    }

    // If a batch was selected, verify it is still open (prevent stale form submissions)
    if (batch_id) {
      const { data: batch } = await supabase
        .from('admission_open_batches')
        .select('id, allow_waitlist, seats_left')
        .eq('id', batch_id)
        .maybeSingle()

      if (!batch) {
        return NextResponse.json(
          { error: 'This batch is no longer accepting admissions. Please refresh and try again.' },
          { status: 409 }
        )
      }

      // Block if batch is full and waitlist is disabled
      if (batch.seats_left !== null && batch.seats_left <= 0 && !batch.allow_waitlist) {
        return NextResponse.json(
          { error: 'This batch is full. Please select a different batch or contact us directly.' },
          { status: 409 }
        )
      }

      // The batch must belong to the institute that owns this website
      const { data: owner } = await supabase
        .from('batches')
        .select('tenant_id')
        .eq('id', batch_id)
        .maybeSingle()
      if (owner?.tenant_id !== tenantId) {
        return NextResponse.json({ error: 'This batch was not found. Please refresh and try again.' }, { status: 409 })
      }
    }

    if (!tenantId) {
      console.error('[enquiry] could not resolve tenant')
      return NextResponse.json({ error: 'Failed to submit enquiry. Please try again.' }, { status: 500 })
    }

    const { error } = await supabase.from('enquiries').insert({
      name: name.trim(),
      phone: phone.trim(),
      email: email?.trim() || null,
      class_interested: batch_name?.trim() || null,  // legacy column kept populated
      batch_id: batch_id || null,
      batch_name: batch_name?.trim() || null,
      message: message?.trim() || null,
      source: 'website',
      tenant_id: tenantId,
    })

    if (error) {
      console.error('[enquiry] insert error:', error)
      return NextResponse.json({ error: 'Failed to submit enquiry. Please try again.' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[enquiry] unexpected error:', err)
    return NextResponse.json({ error: 'Something went wrong.' }, { status: 500 })
  }
}
