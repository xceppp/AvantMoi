import { Navigate } from 'react-router-dom'
import { useApp } from '../store/AppStore'
import type { UserRole } from '../types'
import { AdminApp } from './admin/AdminApp'
import { RoleLogin } from './auth/RoleLogin'
import { BarberApp } from './barber/BarberApp'
import { ClientApp } from './client/ClientApp'

const PORTAL_HOME: Record<UserRole, string> = {
  client: '/client',
  admin: '/admin',
  barber: '/barber1',
}

export function RolePortal({
  role,
  portalLabel,
}: {
  role: UserRole
  portalLabel: string
}) {
  const { session } = useApp()

  if (!session) {
    return <RoleLogin expectedRole={role} portalLabel={portalLabel} />
  }

  if (session.role !== role) {
    return <Navigate to={PORTAL_HOME[session.role]} replace />
  }

  if (role === 'client') return <ClientApp />
  if (role === 'admin') return <AdminApp />
  return <BarberApp />
}
