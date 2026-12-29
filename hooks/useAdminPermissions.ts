// hooks/useAdminPermissions.ts
// Client-side hook that fetches the current admin's resolved permissions once
// and makes them available without exposing role logic or override maps.
//
// Usage:
//   const { permissions, role, loading } = useAdminPermissions()
//   if (!permissions?.can_manage_fees) return <AccessDenied />

'use client'

import { useEffect, useState } from 'react'
import type { PermissionKey }  from '@/lib/rbac'

export type ResolvedPermissions = Record<PermissionKey, boolean>

export interface AdminPermissionsState {
  id:          string | null
  name:        string | null
  email:       string | null
  role:        string | null
  tenant_id:   string | null
  permissions: ResolvedPermissions | null
  is_platform_owner: boolean
  loading:     boolean
  error:       string | null
}

export function useAdminPermissions(): AdminPermissionsState {
  const [state, setState] = useState<AdminPermissionsState>({
    id: null, name: null, email: null, role: null, tenant_id: null,
    permissions: null, is_platform_owner: false, loading: true, error: null,
  })

  useEffect(() => {
    let cancelled = false

    fetch('/api/admin/rbac/me')
      .then(async res => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(body?.error ?? `HTTP ${res.status}`)
        }
        return res.json()
      })
      .then(data => {
        if (!cancelled) {
          setState({
            id:          data.id,
            name:        data.name,
            email:       data.email,
            role:        data.role,
            tenant_id:   data.tenant_id,
            permissions: data.permissions,
            is_platform_owner: data.is_platform_owner,
            loading:     false,
            error:       null,
          })
        }
      })
      .catch(err => {
        if (!cancelled) {
          setState(prev => ({ ...prev, loading: false, error: err.message }))
        }
      })

    return () => { cancelled = true }
  }, [])

  return state
}
