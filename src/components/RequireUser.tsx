import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import type { User } from '@/api'
import { useSession } from '@/lib/session'

export function RequireUser({ role, children }: { role?: User['role']; children: (user: User) => ReactNode }) {
  const { user } = useSession()
  const { pathname } = useLocation()
  if (user === undefined) return <div className="page-loading" aria-busy="true" />
  if (!user) return <Navigate to="/login" state={{ from: pathname }} replace />
  if (role && user.role !== role) return <Navigate to="/account" replace />
  return children(user)
}
