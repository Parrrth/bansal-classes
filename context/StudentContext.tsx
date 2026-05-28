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
<<<<<<< HEAD
  tenant_id: string | null
  school_name: string | null

  // Derived from joins
  batch_name: string | null
  guardian_name: string | null
  guardian_phone: string | null

  // Profile / portal fields
=======
  batch_name: string | null      // from batches(name) join
>>>>>>> 56f2e34cd5005a854b14ecddaaa87094f4167a61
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
<<<<<<< HEAD
=======
  school_name: string | null
  tenant_id: string | null
  // guardian info via join
  guardian_name: string | null   // from guardians(full_name)
  guardian_phone: string | null  // from guardians(phone_whatsapp)
>>>>>>> 56f2e34cd5005a854b14ecddaaa87094f4167a61
}

type StudentContextValue = {
  student: StudentRow | null
  loaded: boolean               // true once we’ve *tried* to resolve a student row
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

<<<<<<< HEAD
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
  'batches(name)',                    // FK: students.batch_id -> batches.id
  'guardians(full_name,phone_whatsapp)', // FK: students.guardian_id -> guardians.id
].join(',')

function mapRow(raw: any): StudentRow {
  const batch = raw.batches as { name?: string } | null | undefined
  const guardian = raw.guardians as
    | { full_name?: string; phone_whatsapp?: string }
    | null
    | undefined

  return {
    id: raw.id,
    name: raw.name,
    email: raw.email ?? null,
    phone: raw.phone ?? null,
    student_code: raw.student_code,
    login_email: raw.login_email ?? null,
    batch_id: raw.batch_id ?? null,
    tenant_id: raw.tenant_id ?? null,
    school_name: raw.school_name ?? null,
    batch_name: batch?.name ?? null,
    guardian_name: guardian?.full_name ?? null,
    guardian_phone: guardian?.phone_whatsapp ?? null,
    profile_image_url: raw.profile_image_url ?? null,
    address: raw.address ?? null,
    must_change_password: raw.must_change_password ?? false,
    account_status: raw.account_status ?? 'ACTIVE',
    is_login_enabled: raw.is_login_enabled ?? true,
    class_level: raw.class_level ?? null,
    stream: raw.stream ?? null,
    dob: raw.dob ?? null,
    gender: raw.gender ?? null,
    admission_date: raw.admission_date ?? null,
    roll_number: raw.roll_number ?? null,
=======
// Exact columns that exist on the students table + joined relations
const STUDENT_SELECT = [
  'id', 'name', 'email', 'phone', 'student_code', 'login_email',
  'batch_id', 'profile_image_url', 'address',
  'must_change_password', 'account_status', 'is_login_enabled',
  'class_level', 'stream', 'dob', 'gender',
  'admission_date', 'roll_number', 'school_name', 'tenant_id',
  'batches(name)',          // batch_id FK -> batches.name
  'guardians(full_name,phone_whatsapp)', // guardian_id FK -> guardians
].join(',')

function mapRow(raw: Record<string, unknown>): StudentRow {
  return {
    id:                   raw.id as string,
    name:                 raw.name as string,
    email:                (raw.email as string) ?? null,
    phone:                (raw.phone as string) ?? null,
    student_code:         raw.student_code as string,
    login_email:          (raw.login_email as string) ?? null,
    batch_id:             (raw.batch_id as string) ?? null,
    batch_name:           (raw.batches as { name?: string } | null)?.name ?? null,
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
    school_name:          (raw.school_name as string) ?? null,
    tenant_id:            (raw.tenant_id as string) ?? null,
    guardian_name:        (raw.guardians as { full_name?: string } | null)?.full_name ?? null,
    guardian_phone:       (raw.guardians as { phone_whatsapp?: string } | null)?.phone_whatsapp ?? null,
>>>>>>> 56f2e34cd5005a854b14ecddaaa87094f4167a61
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
        const {  { user }, error: authErr } = await supabase.auth.getUser()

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

<<<<<<< HEAD
        // 2) Primary path: auth_user_id match
        const {  byAuthId, error: byAuthErr } = await supabase
=======
        // PRIMARY: match by auth_user_id (fast, indexed)
        const { data: byAuthId, error: err1 } = await supabase
>>>>>>> 56f2e34cd5005a854b14ecddaaa87094f4167a61
          .from('students')
          .select(STUDENT_SELECT)
          .eq('auth_user_id', user.id)
          .maybeSingle()

        if (cancelled) return

<<<<<<< HEAD
        if (byAuthErr) {
          console.error('[StudentContext] auth_user_id lookup error:', byAuthErr)
          setError(byAuthErr.message)
=======
        if (err1) {
          console.error('[StudentContext] auth_user_id lookup error:', err1)
          setError(err1.message)
>>>>>>> 56f2e34cd5005a854b14ecddaaa87094f4167a61
          setLoaded(true)
          return
        }

        if (byAuthId) {
<<<<<<< HEAD
          setStudent(mapRow(byAuthId))
=======
          setStudent(mapRow(byAuthId as Record<string, unknown>))
>>>>>>> 56f2e34cd5005a854b14ecddaaa87094f4167a61
          setLoaded(true)
          return
        }

<<<<<<< HEAD
        // 3) Fallback: legacy / imported students (login_email == auth.email)
=======
        // FALLBACK: match by login_email = auth email
        // Handles CSV-imported students where auth_user_id was never written.
>>>>>>> 56f2e34cd5005a854b14ecddaaa87094f4167a61
        if (user.email) {
          const {  byEmail, error: byEmailErr } = await supabase
            .from('students')
            .select(STUDENT_SELECT)
            .eq('login_email', user.email)
            .maybeSingle()

          if (cancelled) return

<<<<<<< HEAD
          if (byEmailErr) {
            console.error('[StudentContext] email fallback error:', byEmailErr)
            setError(byEmailErr.message)
=======
          if (err2) {
            console.error('[StudentContext] email fallback error:', err2)
            setError(err2.message)
>>>>>>> 56f2e34cd5005a854b14ecddaaa87094f4167a61
            setLoaded(true)
            return
          }

          if (byEmail) {
<<<<<<< HEAD
            // Backfill auth_user_id so next login hits primary path
            supabase
              .from('students')
              .update({ auth_user_id: user.id })
              .eq('id', byEmail.id)
              .then(({ error: upErr }) => {
                if (upErr) {
                  console.warn('[StudentContext] backfill auth_user_id failed:', upErr)
                }
              })

            setStudent(mapRow(byEmail))
=======
            // Backfill auth_user_id so next login hits the fast primary path
            supabase
              .from('students')
              .update({ auth_user_id: user.id })
              .eq('id', (byEmail as Record<string, unknown>).id)
              .then(({ error: upErr }) => {
                if (upErr) console.warn('[StudentContext] backfill failed:', upErr)
              })

            setStudent(mapRow(byEmail as Record<string, unknown>))
>>>>>>> 56f2e34cd5005a854b14ecddaaa87094f4167a61
            setLoaded(true)
            return
          }
        }

<<<<<<< HEAD
        // 4) No student row associated with this auth account
        console.warn(
          '[StudentContext] No student row found for user',
          user.id,
          user.email ?? '(no email)',
        )
        setStudent(null)
        setLoaded(true)
      } catch (e: any) {
        if (cancelled) return
        const msg = e?.message || 'Unexpected error'
        console.error('[StudentContext] Unexpected error:', msg)
        setError(msg)
        setLoaded(true)
=======
        // No student record found for this auth account
        console.warn('[StudentContext] No student row found for user:', user.id, user.email)
        setLoaded(true)
      } catch (e: unknown) {
        if (!cancelled) {
          const msg = e instanceof Error ? e.message : 'Unknown error'
          console.error('[StudentContext] Unexpected error:', msg)
          setError(msg)
          setLoaded(true)
        }
>>>>>>> 56f2e34cd5005a854b14ecddaaa87094f4167a61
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

<<<<<<< HEAD
=======
/** Full context — use this when you need loaded/error/reload */
>>>>>>> 56f2e34cd5005a854b14ecddaaa87094f4167a61
export function useStudentContext() {
  return useContext(StudentContext)
}

<<<<<<< HEAD
=======
/** Convenience — returns student only (backwards-compatible with useStudent() callers) */
>>>>>>> 56f2e34cd5005a854b14ecddaaa87094f4167a61
export function useStudent() {
  return useContext(StudentContext).student
}
