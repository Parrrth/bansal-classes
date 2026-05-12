'use client'

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { createClient } from '@/lib/supabase/client'

export type StudentProfile = {
  id: string
  name: string
  student_code: string | null
  batch_id: string | null
  batch_name: string | null
  class_level: number | null
  stream: string | null
  phone: string | null
  email: string | null
  admission_date: string | null
  account_status: string
  must_change_password: boolean
  profile_image_url: string | null
}

const StudentCtx = createContext<StudentProfile | null>(null)

export function useStudent() {
  return useContext(StudentCtx)
}

export function StudentProvider({ children }: { children: ReactNode }) {
  const [student, setStudent] = useState<StudentProfile | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      supabase
        .from('students')
        .select(`
          id, name, student_code, batch_id,
          class_level, stream, phone, email,
          admission_date, account_status,
          must_change_password, profile_image_url,
          batches ( name )
        `)
        .eq('auth_user_id', user.id)
        .single()
        .then(({ data }) => {
          if (!data) return
          setStudent({
            id: data.id,
            name: data.name,
            student_code: data.student_code ?? null,
            batch_id: data.batch_id ?? null,
            batch_name: (data.batches as any)?.name ?? null,
            class_level: data.class_level ?? null,
            stream: data.stream ?? null,
            phone: data.phone ?? null,
            email: data.email ?? null,
            admission_date: data.admission_date ?? null,
            account_status: data.account_status ?? 'ACTIVE',
            must_change_password: data.must_change_password ?? false,
            profile_image_url: data.profile_image_url ?? null,
          })
        })
    })
  }, [])

  return <StudentCtx.Provider value={student}>{children}</StudentCtx.Provider>
}
