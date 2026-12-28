// lib/studentImport.ts
// Server-side: matches imported student codes to students of ONE institute.
// Two institutes may use the same code, so a code alone must never decide which student to update.
import type { SupabaseClient } from '@supabase/supabase-js'

/** student_code → id, for the codes this institute already has. Throws when the lookup fails. */
export async function existingStudentIds(service: SupabaseClient, tenantId: string, codes: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(codes.filter(Boolean))]
  const found = new Map<string, string>()
  for (let i = 0; i < unique.length; i += 100) {
    const { data, error } = await service
      .from('students').select('id, student_code').eq('tenant_id', tenantId).in('student_code', unique.slice(i, i + 100))
    if (error) throw new Error(error.message)
    for (const s of data ?? []) found.set(s.student_code, s.id)
  }
  return found
}
