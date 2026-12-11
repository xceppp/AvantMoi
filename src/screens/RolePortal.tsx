import { lazy, Suspense, useCallback, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { PortalFrame } from '../components/PortalFrame'
import { usePlatform } from '../platform/client/PlatformProvider'
import { useSalonTheme } from '../platform/client/salonTheme'
import { ClientAudienceContext, type ClientAudience } from './client/audience'
import { useStaffSession, type StaffRole } from '../platform/client/staffSession'
import { useApp } from '../store/AppStore'
import type { UserRole } from '../types'
import { RoleLogin } from './auth/RoleLogin'
import { StaffLogin } from './staff/StaffLogin'

const ManagerApp = lazy(() =>
  import('./manager/ManagerApp').then((m) => ({ default: m.ManagerApp })),
)
const StaffApp = lazy(() =>
  import('./staff/StaffApp').then((m) => ({ default: m.StaffApp })),
)
const ClientApp = lazy(() =>
  import('./client/ClientApp').then((m) => ({ default: m.ClientApp })),
)

/** Gérant et équipe : session donnée par le serveur, limitée à leur salon. */
export function StaffPortal({ role }: { role: StaffRole }) {
  const { transport, mode } = usePlatform()
  const navigate = useNavigate()
  const [session, setSession] = useStaffSession(role)
  const expire = useCallback(() => setSession(null), [setSession])
  const logout = useCallback(() => {
    if (session) void transport.call('auth.logout', {}, { token: session.token }).catch(() => {})
    setSession(null)
    if (mode === 'demo') navigate('/demo')
  }, [mode, navigate, session, setSession, transport])

  if (!session) return <StaffLogin role={role} onLogin={setSession} />
  return role === 'manager' ? (
    <ManagerApp session={session} onLogout={logout} onExpired={expire} />
  ) : (
    <StaffApp session={session} onLogout={logout} onExpired={expire} />
  )
}

function ClientPortal({ portalLabel }: { portalLabel: string }) {
  const { session } = useApp()
  if (!session || session.role !== 'client') {
    return <RoleLogin expectedRole="client" portalLabel={portalLabel} />
  }
  return <ClientApp />
}

export function RolePortal({
  role,
  portalLabel,
  audience = null,
  chrome = null,
}: {
  role: UserRole
  portalLabel: string
  audience?: ClientAudience | null
  chrome?: ReactNode
}) {
  useSalonTheme(audience === 'women' ? 'women' : null)
  return (
    <ClientAudienceContext.Provider value={audience}>
      <PortalFrame role={role} chrome={chrome}>
        <Suspense fallback={<div className="portal-loading">Chargement…</div>}>
          {role === 'client' ? (
            <ClientPortal portalLabel={portalLabel} />
          ) : (
            <StaffPortal role={role === 'admin' ? 'manager' : 'staff'} />
          )}
        </Suspense>
      </PortalFrame>
    </ClientAudienceContext.Provider>
  )
}
