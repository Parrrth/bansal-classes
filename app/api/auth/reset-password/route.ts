// POST /api/auth/reset-password — public. { token, password }
// Second half of "Forgot password": the token from the email proves who is asking.
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { markPasswordChosen, MIN_PASSWORD } from '@/lib/studentLogin'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const token = typeof body?.token === 'string' ? body.token : ''
    const password = typeof body?.password === 'string' ? body.password : ''
    // Checked first, because the token can only be used once
    if (password.length < MIN_PASSWORD) {
      return NextResponse.json({ error: `Password must be at least ${MIN_PASSWORD} characters.` }, { status: 400 })
    }
    if (!token) return NextResponse.json({ error: 'This link is not complete. Please request a new one.' }, { status: 400 })

    const supabase = await createClient()
    const { data, error: tokenError } = await supabase.auth.verifyOtp({ type: 'recovery', token_hash: token })
    if (tokenError || !data.user) {
      return NextResponse.json({ error: 'This link has expired or was already used. Please request a new one.' }, { status: 400 })
    }

    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      await supabase.auth.signOut({ scope: 'local' })
      return NextResponse.json({ error: `${error.message} Please request a new link and try another password.` }, { status: 400 })
    }

    const flagError = await markPasswordChosen(createServiceClient(), data.user.id)
    // They would only be asked to change it once more, so this is not a failure for them
    if (flagError) console.error('[reset-password] flags:', flagError)

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[reset-password]', err)
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
