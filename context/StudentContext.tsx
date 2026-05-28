'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

/**
 * Mirrors real DB schema:
 *  - public.students       [id, auth_user_id, guardian_id, batch_id, school_name, class_level, stream,
 *                           admission_date, is_active, parent_phone_whatsapp, name, student_code,
 *                           login_email, is_login_enabled, must_change_password, account_status,
 *                           is_temp_password, force_password_reset, password_reset_at,
 *                           temp_password_expires_at, updated_at, created_at, phone, dob, gender,
 *                           address, profile_image_url, email, roll_number, tenant_id]
 *  - public.batches        [id, name, ...]
 *  - public.guardians      [id, full_name, phone_whatsapp, email, relation, tenant_id]
 */

export type StudentRow = {
  id: string
  name: string
  email: string | null
  phone: string | null
  student_code: string
  login_email: string | null

  // DB references
  batch_id: string | null
  tenant_id: string | null
  school_name: string | null

  // Derived from joins
  batch_name: string | null
  guardian_name: string | null
  guardian_phone: string | null

  // Profile / portal fields
  profile_image_url: string | null
  address: string | null
  must_change_password: boolean
  account_status: string
  is_login_enabled: boolean
  class_level: number | null
  stream: string | null
  dob: string | null
  gender: string | null
  admission_date: string | null
  roll_number: string | null
}

type StudentContextValue = {
  student: StudentRow | null
  loaded: boolean               // true once we've *tried* to resolve a student row
  error: string | null          // unexpected technical errors only
  reload: () => void            // manual refresh from any page
}

// Default context avoids null-check boilerplate
const StudentContext = createContext<StudentContextValue>({
  student: null,
  loaded: false,
  error: null,
  reload: () => {},
})

// Minimal, DB-accurate select with joins
const STUDENT_SELECT = [
  'id',
  'name',
  'email',
  'phone',
  'student_code',
  'login_email',
  'batch_id',
  'profile_image_url',
  'address',
  'must_change_password',
  'account_status',
  'is_login_enabled',
  'class_level',
  'stream',
  'dob',
  'gender',
  'admission_date',
  'roll_number',
  'school_name',
  'tenant_id',
  'batches(name)',                       // FK: students.batch_id -> batches.id
  'guardians(full_name,phone_whatsapp)', // FK: students.guardian_id -> guardians.id
].join(',')

function mapRow(raw: Record<string, unknown>): StudentRow {
  const batch = raw.batches as { name?: string } | null | undefined
  const guardian = raw.guardians as
    | { full_name?: string; phone_whatsapp?: string }
    | null
    | undefined

  return {
    id:                   raw.id as string,
    name:                 raw.name as string,
    email:                (raw.email as string) ?? null,
    phone:                (raw.phone as string) ?? null,
    student_code:         raw.student_code as string,
    login_email:          (raw.login_email as string) ?? null,
    batch_id:             (raw.batch_id as string) ?? null,
    tenant_id:            (raw.tenant_id as string) ?? null,
    school_name:          (raw.school_name as string) ?? null,
    batch_name:           batch?.name ?? null,
    guardian_name:        guardian?.full_name ?? null,
    guardian_phone:       guardian?.phone_whatsapp ?? null,
    profile_image_url:    (raw.profile_image_url as string) ?? null,
    address:              (raw.address as string) ?? null,
    must_change_password: (raw.must_change_password as boolean) ?? false,
    account_status:       (raw.account_status as string) ?? 'ACTIVE',
    is_login_enabled:     (raw.is_login_enabled as boolean) ?? true,
    class_level:          (raw.class_level as number) ?? null,
    stream:               (raw.stream as string) ?? null,
    dob:                  (raw.dob as string) ?? null,
    gender:               (raw.gender as string) ?? null,
    admission_date:       (raw.admission_date as string) ?? null,
    roll_number:          (raw.roll_number as string) ?? null,
  }
}

export function StudentProvider({ children }: { children: React.ReactNode }) {
  const [student, setStudent] = useState<StudentRow | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [refreshToken, setRefreshToken] = useState(0)

  const reload = () => setRefreshToken((t) => t + 1)

  useEffect(() => {
    let cancelled = false
    const supabase = createClient()

    async function resolveStudent() {
      setLoaded(false)
      setError(null)

      try {
        // 1) Who is logged in?
        const { data: { user }, error: authErr } = await supabase.auth.getUser()

        if (authErr) {
          console.error('[StudentContext] auth.getUser error:', authErr)
          if (!cancelled) {
            setError(authErr.message)
            setLoaded(true)
          }
          return
        }

        if (!user) {
          // Not logged in – layout will redirect to /portal
          if (!cancelled) setLoaded(true)
          return
        }

        // 2) Primary path: auth_user_id match
        const { data: byAuthId, error: byAuthErr } = await supabase
          .from('students')
          .select(STUDENT_SELECT)
          .eq('auth_user_id', user.id)
          .maybeSingle()

        if (cancelled) return

        if (byAuthErr) {
          console.error('[StudentContext] auth_user_id lookup error:', byAuthErr)
          setError(byAuthErr.message)
          setLoaded(true)
          return
        }

        if (byAuthId) {
          setStudent(mapRow(byAuthId as unknown as Record<string, unknown>))
          setLoaded(true)
          return
        }

        // 3) Fallback: legacy / imported students (login_email == auth.email)
        // Handles CSV-imported students where auth_user_id was never written.
        if (user.email) {
          const { data: byEmail, error: byEmailErr } = await supabase
            .from('students')
            .select(STUDENT_SELECT)
            .eq('login_email', user.email)
            .maybeSingle()

          if (cancelled) return

          if (byEmailErr) {
            console.error('[StudentContext] email fallback error:', byEmailErr)
            setError(byEmailErr.message)
            setLoaded(true)
            return
          }

          if (byEmail) {
            // Backfill auth_user_id so next login hits primary path
            supabase
              .from('students')
              .update({ auth_user_id: user.id })
              .eq('id', (byEmail as unknown as Record<string, unknown>).id as string)
              .then(({ error: upErr }) => {
                if (upErr) {
                  console.warn('[StudentContext] backfill auth_user_id failed:', upErr)
                }
              })

            setStudent(mapRow(byEmail as unknown as Record<string, unknown>))
            setLoaded(true)
            return
          }
        }

        // 4) No student row associated with this auth account
        console.warn(
          '[StudentContext] No student row found for user',
          user.id,
          user.email ?? '(no email)',
        )
        setStudent(null)
        setLoaded(true)
      } catch (e: unknown) {
        if (cancelled) return
        const msg = e instanceof Error ? e.message : 'Unexpected error'
        console.error('[StudentContext] Unexpected error:', msg)
        setError(msg)
        setLoaded(true)
      }
    }

    resolveStudent()
    return () => {
      cancelled = true
    }
  }, [refreshToken])

  return (
    <StudentContext.Provider value={{ student, loaded, error, reload }}>
      {children}
    </StudentContext.Provider>
  )
}

/** Full context — use this when you need loaded/error/reload */
export function useStudentContext() {
  return useContext(StudentContext)
}

/** Convenience — returns student only (backwards-compatible with useStudent() callers) */
export function useStudent() {
  return useContext(StudentContext).student
}
