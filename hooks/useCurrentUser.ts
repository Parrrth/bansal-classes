import { useGlobalConfig } from '@/context/GlobalConfigContext'

/**
 * Convenience hook — wraps GlobalConfigContext.
 * Use this anywhere you need the current user's profile.
 */
export function useCurrentUser() {
  const { user, loading } = useGlobalConfig()

  return {
    user,
    loading,
    isAdmin: user?.role === 'admin',
    isStudent: user?.role === 'student',
    isFaculty: user?.role === 'faculty',
    isAccountant: user?.role === 'accountant',
    needsPasswordReset: user?.force_password_reset === true,
  }
}