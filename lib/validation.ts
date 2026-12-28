// lib/validation.ts
import { z } from 'zod'
import { isPlaceholderEmail } from '@/lib/studentStatus'

/**
 * Any Postgres uuid. Zod 4's z.uuid() only accepts RFC versions 1-8 and rejects
 * hand-seeded ids such as 50000000-0000-0000-0000-000000000001.
 */
export const dbId = (message: string) => z.guid(message)

export const loginEmail = (message = 'Enter a valid login email.') =>
  z.string(message).trim().toLowerCase().pipe(z.email(message).refine(e => !isPlaceholderEmail(e), 'Enter a real email address that can receive mail.'))

/** The first problem in plain words, instead of a bare "Validation failed". */
export function validationMessage(error: z.ZodError) {
  const issue = error.issues[0]
  if (!issue) return 'Validation failed'
  const field = issue.path.join('.')
  return field ? `${issue.message} (${field})` : issue.message
}
