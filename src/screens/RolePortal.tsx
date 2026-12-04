import { Navigate } from 'react-router-dom'
import { PortalFrame } from '../components/PortalFrame'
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

  let screen = <RoleLogin expectedRole={role} portalLabel={portalLabel} />
  if (session && session.role !== role) {
    screen = <Navigate to={PORTAL_HOME[session.role]} replace />
  } else if (session && role === 'client') {
    screen = <ClientApp />
  } else if (session && role === 'admin') {
    screen = <AdminApp />
  } else if (session && role === 'barber') {
    screen = <BarberApp />
  }

  return <PortalFrame role={role}>{screen}</PortalFrame>
}
