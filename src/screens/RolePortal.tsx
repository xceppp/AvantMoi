import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { PortalFrame } from '../components/PortalFrame'
import { useApp } from '../store/AppStore'
import type { UserRole } from '../types'
import { RoleLogin } from './auth/RoleLogin'

const AdminApp = lazy(() =>
  import('./admin/AdminApp').then((m) => ({ default: m.AdminApp })),
)
const BarberApp = lazy(() =>
  import('./barber/BarberApp').then((m) => ({ default: m.BarberApp })),
)
const ClientApp = lazy(() =>
  import('./client/ClientApp').then((m) => ({ default: m.ClientApp })),
)

const PORTAL_HOME: Record<UserRole, string> = {
  client: '/client',
  admin: '/admin',
  barber: '/barber1',
}

export function RolePortal({
  role,
  portalLabel,
  homes = PORTAL_HOME,
  chrome = null,
}: {
  role: UserRole
  portalLabel: string
  homes?: Record<UserRole, string>
  chrome?: ReactNode
}) {
  const { session } = useApp()

  let screen = <RoleLogin expectedRole={role} portalLabel={portalLabel} />
  if (session && session.role !== role) {
    screen = <Navigate to={homes[session.role]} replace />
  } else if (session && role === 'client') {
    screen = <ClientApp />
  } else if (session && role === 'admin') {
    screen = <AdminApp />
  } else if (session && role === 'barber') {
    screen = <BarberApp />
  }

  return (
    <PortalFrame role={role} chrome={chrome}>
      <Suspense fallback={<div className="portal-loading">Chargement…</div>}>
        {screen}
      </Suspense>
    </PortalFrame>
  )
}
