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
  batch_name: string | null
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
  guardian_name: string | null
  guardian_phone: string | null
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

const STUDENT_SELECT = `
  id, name, email, phone,
  student_code, login_email,
  batch_id, profile_image_url, address,
  must_change_password, account_status,
  is_login_enabled, class_level, stream,
  dob, gender, admission_date,
  roll_number,
  guardian_name, guardian_phone,
  batches(name)
`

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

        // Primary: lookup by auth_user_id (fast, indexed)
        const { data: byAuthId, error: err1 } = await supabase
          .from('students')
          .select(STUDENT_SELECT)
          .eq('auth_user_id', user.id)
          .maybeSingle() // returns null (not PGRST116 error) when no row found

        if (cancelled) return

        if (byAuthId) {
          setStudent({
            ...byAuthId,
            batch_name: (byAuthId as any).batches?.name ?? null,
          } as StudentRow)
          setLoaded(true)
          return
        }

        if (err1) {
          setError(err1.message)
          setLoaded(true)
          return
        }

        // Fallback: match by login_email == user.email
        // Handles CSV-imported students whose auth_user_id was never written to DB.
        if (user.email) {
          const { data: byEmail, error: err2 } = await supabase
            .from('students')
            .select(STUDENT_SELECT)
            .eq('login_email', user.email)
            .maybeSingle()

          if (cancelled) return

          if (byEmail && !err2) {
            // Backfill auth_user_id so future logins skip this fallback path
            supabase
              .from('students')
              .update({ auth_user_id: user.id })
              .eq('id', byEmail.id)
              .then(() => {}) // fire-and-forget, non-blocking

            setStudent({
              ...byEmail,
              batch_name: (byEmail as any).batches?.name ?? null,
            } as StudentRow)
            setLoaded(true)
            return
          }

          if (err2) {
            setError(err2.message)
            setLoaded(true)
            return
          }
        }

        // No student record linked to this auth account
        setLoaded(true)
      } catch (e: unknown) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Unknown error')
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

/** Full context — use this when you need loaded/error/reload state */
export function useStudentContext() {
  return useContext(StudentContext)
}

/** Convenience hook — returns student only (backwards-compatible) */
export function useStudent() {
  return useContext(StudentContext).student
}
