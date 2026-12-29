// POST /api/auth/change-password — signed-in student or admin. { current, password }
// The only place that ends the forced change at first sign-in, and only after a real change.
import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { markPasswordChosen, MIN_PASSWORD } from '@/lib/accountLogin'

const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.email) return fail(401, 'Please sign in again.')

    const service = createServiceClient()
    const [{ data: admin }, { data: student }] = await Promise.all([
      service.from('admins').select('id').eq('auth_user_id', user.id).eq('is_active', true).maybeSingle(),
      service.from('students').select('id').eq('auth_user_id', user.id).maybeSingle(),
    ])
    if (!admin && !student) return fail(403, 'No active account found.')

    const body = await req.json().catch(() => ({}))
    const current = typeof body?.current === 'string' ? body.current : ''
    const password = typeof body?.password === 'string' ? body.password : ''
    if (password.length < MIN_PASSWORD) return fail(400, `Password must be at least ${MIN_PASSWORD} characters.`)
    if (password === current) return fail(400, 'Choose a password that is different from your current one.')

    const { error: currentError } = await supabase.auth.signInWithPassword({ email: user.email, password: current })
    if (currentError) {
      return currentError.code === 'invalid_credentials'
        ? fail(400, 'Current password is incorrect.')
        : fail(currentError.status ?? 500, currentError.message)
    }

    const { error } = await supabase.auth.updateUser({ password })
    if (error) return fail(400, error.message)

    const flagError = await markPasswordChosen(service, user.id)
    if (flagError) {
      console.error('[change-password] flags:', flagError)
      return fail(500, 'Your password was changed, but we could not finish. Please sign in again with the new password.')
    }
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[change-password]', err)
    return fail(500, 'Something went wrong. Please try again.')
  }
}
