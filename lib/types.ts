// lib/types.ts

export type FeeStatus = 'PAID' | 'UNPAID'

export interface Batch {
  id: string
  name: string | null
  description?: string | null
  createdat?: string | null
}

export interface Student {
  id: string
  name: string | null
  studentcode: string | null
  batchid: string | null
  email?: string | null
  phone?: string | null
  parentphone?: string | null
  address?: string | null
  createdat?: string | null
  // joined
  batches?: Batch | null
}

export interface FeeInstallment {
  id: string
  studentid: string
  installmentno: number | null
  label: string | null
  duedate: string | null
  amount: number | null
  status: FeeStatus | null
  paidat: string | null
  createdat: string | null
  updatedat: string | null
  // joined
  students?: Pick<Student, 'id' | 'name' | 'studentcode' | 'batchid'> | null
}

export interface AttendanceRecord {
  id: string
  studentid: string
  date: string
  status: 'PRESENT' | 'ABSENT' | 'LATE'
  createdat?: string | null
}