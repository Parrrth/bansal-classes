'use client'

import { useGlobalConfig } from '@/context/GlobalConfigContext'
import { studentAccent } from '@/lib/studentAccent'
import { useStudentContext } from '@/context/StudentContext'
import ChangePasswordForm from '@/components/ChangePasswordForm'

export default function ChangePasswordPage() {
  const { config } = useGlobalConfig()
  const { student } = useStudentContext()
  return <ChangePasswordForm accent={studentAccent(config)} temporary={!!student?.must_change_password}
    opens="your student portal" next="/dashboard/student" />
}
