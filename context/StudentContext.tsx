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
  is_login_enabled: boolean  is_login_enabled: boolean  is_login_: s  is_login_enabled: boolean  is_login_enabled: boolean  is_login_: s  is_login_enabled: boolean  is_login_enabled: boolean  is_login_: s  is_login_enabled: boolean  is_login_enabled: b
ttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttt bttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttt btttxttttttttttttttttttttttttttttttttttttttttttttttttttt ntttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttt STUDtttttttttttttttttttttttttttttttttttttttt
           ode,           ode,           ode,           ode,           ode,         as           ode,           ode,           odclass_level, stream,
  dob, gender, admission_date,
  roll_number,
  guardian_name, guardian_phone,
  batches(na  batches(na  bunction StudentProvider({ children }:  batches(na  batches(ctNo  batches(na  batches(na  se  batches(na  batches(na  ntRow | n  batches(na  batches(nde  batches(na  batches(na  buncse  batches(na  batches(tError]   = useState<string | null>(null)
  const [tick,    setTick]    = useState(0)

  function reload() { setTick(t => t + 1) }

  useEffect(() => {
    let cancelled = false
    const supabase = createClient()

    async function fetchStudent() {
                                                                                                                                                                                                                                                                                                                           const {  byAuthId, error: err1 } = await supabase
          .from('students')
          .select(STUDENT_SELECT)
          .eq('auth_user_id', user.id)
          .maybeSingle() //          .ma (          .maybeSingle()ound

                                                                                                                                                                                                                                                                                   rr                                                                                                              // Fallback: match by login_email == auth user email
          // Covers CSV-imported students whos          // Covers CSV-imported students whos          // Covers CSV-imported students whos          // Covers CSV-imported students whos          // Covers CSV-imported students whos          // Covers CSV-imported students whos          // Covers CSV-imported students whos          // Covers CSV-imported students whos          // Covers CSV-imported studentsth          // Covers CSV-imsu          // Covers CSV-importedud          // Covers CSV-imported stud_u          // Covers CSV-imported students whos          // Covers C      .then(() => {})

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

          // No student record found for this auth account
          setLoaded(true)
        }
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
export function usexport function usexport function usexport function usexport funcho "✅ StudentContext done"

# ── FIX 2: Signout route — # ── ON not redirect ────────────────────────────
cat > app/api/auth/signout/route.ts << 'EOF'
// app/// app/// ign// app/// app/// ign// app/// app/// ign// app/// app/// ut// app/// app/// ign// anavigation �// app/// app/// ign// ap ser// app/// app///ts
// whic// whic// whic// whic// whic// whic// whic// whic// whic// whic// wonse } from 'next/server'
import { creimportent } froimport { creimpor/simport { creimportent } froimporST(reqimport equest) {
  try {
    const supabase = await createClient()
    await supabase.auth.signOut    await su (_)     await supabase.auOut throws, clear cookies client-side via the response
  }
  return NextResponse.json({ ok: true })
}
