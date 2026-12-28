// lib/studentStatus.ts
/** Addresses the database used to invent ("code@bansal.internal"). No email can ever reach them. */
export const isPlaceholderEmail = (email: string | null | undefined) => /\.internal$/i.test(email?.trim() ?? '')

/** Columns to save for a status change. Approving a self-registered (pending) student also opens their login. */
export function statusChange(previous: string | null | undefined, next: string) {
  return {
    account_status: next,
    ...(previous === 'PENDING' && next === 'ACTIVE' ? { is_active: true, is_login_enabled: true } : {}),
  }
}
