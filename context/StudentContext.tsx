'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export type StudentRow = {
  id: string
  name: string
  email: string | null
  phone: string | null
  student_code: string
  login_email: string | null
  batch_id: string | null
  batch_name: string | null      // from batches(name) join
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
  school_name: string | null
  tenant_id: string | null
  // guardian info via join
  guardian_name: string | null   // from guardians(full_name)
  guardian_phone: string | null  // from guardians(phone_whatsapp)
}

type StudentContextValue = {
  student: StudentRow | null
  loaded: boolean
  error: string | null
  reload: () => void
}

const StudentContext = createContext<StudentContextValue>({
  student: null,
  loaded: false,
  error: null,
  reload: () => {},
})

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
  }
}

export function StudentProvider({ children }: { children: React.ReactNode }) {
  const [student, setStudent] = useState<StudentRow | null>(null)
  const [loaded,  setLoaded]  = useState(false)
  const [error,   setError]   = useState<string | null>(null)
  const [tick,    setTick]    = useState(0)

  function reload() { setTick(t => t + 1) }

  useEffect(() => {
    let cancelled = false
    const supabase = createClient()

    async function fetchStudent() {
      setLoaded(false)
      setError(null)

      try {
        const { data: { user }, error: authErr } = await supabase.auth.getUser()
        if (authErr || !user) {
          if (!cancelled) setLoaded(true)
          return
        }

        // PRIMARY: match by auth_user_id (fast, indexed)
        const { data: byAuthId, error: err1 } = await supabase
          .from('students')
          .select(STUDENT_SELECT)
          .eq('auth_user_id', user.id)
          .maybeSingle()

        if (cancelled) return

        if (err1) {
          console.error('[StudentContext] auth_user_id lookup error:', err1)
          setError(err1.message)
          setLoaded(true)
          return
        }

        if (byAuthId) {
          setStudent(mapRow(byAuthId as Record<string, unknown>))
          setLoaded(true)
          return
        }

        // FALLBACK: match by login_email = auth email
        // Handles CSV-imported students where auth_user_id was never written.
        if (user.email) {
          const { data: byEmail, error: err2 } = await supabase
            .from('students')
            .select(STUDENT_SELECT)
            .eq('login_email', user.email)
            .maybeSingle()

          if (cancelled) return

          if (err2) {
            console.error('[StudentContext] email fallback error:', err2)
            setError(err2.message)
            setLoaded(true)
            return
          }

          if (byEmail) {
            // Backfill auth_user_id so next login hits the fast primary path
            supabase
              .from('students')
              .update({ auth_user_id: user.id })
              .eq('id', (byEmail as Record<string, unknown>).id)
              .then(({ error: upErr }) => {
                if (upErr) console.warn('[StudentContext] backfill failed:', upErr)
              })

            setStudent(mapRow(byEmail as Record<string, unknown>))
            setLoaded(true)
            return
          }
        }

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
      }
    }

    fetchStudent()
    return () => { cancelled = true }
  }, [tick])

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
