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
  date_of_birth: string | null
  guardian_name: string | null
  guardian_phone: string | null
}

const StudentContext = createContext<StudentRow | null>(null)

export function StudentProvider({ children }: { children: React.ReactNode }) {
  const [student, setStudent] = useState<StudentRow | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      supabase
        .from('students')
        .select(`
          id, name, email, phone,
          student_code, login_email,
          batch_id, profile_image_url, address,
          must_change_password, account_status,
          is_login_enabled, class_level, stream,
          dob, gender, admission_date,
          roll_number, date_of_birth,
          guardian_name, guardian_phone,
          batches(name)
        `)
        .eq('auth_user_id', user.id)
        .single()
        .then(({ data }) => {
          if (!data) return
          setStudent({
            ...data,
            batch_name: (data as any).batches?.name ?? null,
          } as StudentRow)
        })
    })
  }, [])

  return (
    <StudentContext.Provider value={student}>
      {children}
    </StudentContext.Provider>
  )
}

export function useStudent() {
  return useContext(StudentContext)
}
