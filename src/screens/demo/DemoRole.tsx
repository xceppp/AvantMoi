import { useEffect, useRef } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { PortalFrame } from '../../components/PortalFrame'
import { usePlatform } from '../../platform/client/PlatformProvider'
import { ATLAS_ID, LINA_ID } from '../../platform/seed'
import { audienceBase, type ClientAudience } from '../client/audience'
import { useStaffSession, type StaffSessionInfo } from '../../platform/client/staffSession'
import { useApp } from '../../store/AppStore'
import type { UserRole } from '../../types'
import { RolePortal } from '../RolePortal'
import { DemoChrome, useDemoSalon } from './DemoChrome'
import { DEMO_HUB, DEMO_PERSONA_PHONE, DEMO_ROLE_PATH } from './demoPaths'

/** /demo/client : ouvre l’espace hommes ou femmes selon le salon choisi dans la barre. */
export function DemoClientIndex() {
  const [salonId] = useDemoSalon()
  return <Navigate to={audienceBase(salonId === LINA_ID ? 'women' : 'men', true)} replace />
}

function DemoClient({ audience }: { audience: ClientAudience }) {
  const { session, switchDemoRole } = useApp()
  const navigate = useNavigate()
  const previousId = useRef<string | null | undefined>(undefined)
  const [salonId, setDemoSalon] = useDemoSalon()
  const audienceSalon = audience === 'women' ? LINA_ID : ATLAS_ID

  useEffect(() => {
    if (salonId !== audienceSalon) setDemoSalon(audienceSalon)
  }, [audienceSalon, salonId, setDemoSalon])

  useEffect(() => {
    if (previousId.current && !session) {
      navigate(DEMO_HUB, { replace: true })
      return
    }
    previousId.current = session?.id ?? null
    if (!session || session.role !== 'client') switchDemoRole('client')
  }, [navigate, session, switchDemoRole])

  const chrome = <DemoChrome active="client" />
  if (!session || session.role !== 'client') {
    return (
      <PortalFrame role="client" chrome={chrome}>
        <div className="portal-loading">Ouverture de l’espace…</div>
      </PortalFrame>
    )
  }
  return (
    <RolePortal
      role="client"
      audience={audience}
      portalLabel={audienceBase(audience, true)}
      chrome={chrome}
    />
  )
}

/** Connecte le gérant ou le coiffeur du salon de démonstration choisi. */
function DemoStaff({ role }: { role: 'admin' | 'barber' }) {
  const staffRole = role === 'admin' ? 'manager' : 'staff'
  const { transport } = usePlatform()
  const [salonId] = useDemoSalon()
  const [session, setSession] = useStaffSession(staffRole)
  const ready = session?.salonId === salonId

  useEffect(() => {
    if (ready) return
    let alive = true
    const persona = DEMO_PERSONA_PHONE[salonId]
    void transport
      .call<StaffSessionInfo>('auth.login', {
        phone: staffRole === 'manager' ? persona.manager : persona.staff,
        role: staffRole,
      })
      .then((next) => {
        if (alive) setSession(next)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [ready, salonId, setSession, staffRole, transport])

  const chrome = <DemoChrome active={role} />
  if (!ready) {
    return (
      <PortalFrame role={role} chrome={chrome}>
        <div className="portal-loading">Ouverture de l’espace…</div>
      </PortalFrame>
    )
  }
  return <RolePortal role={role} portalLabel={DEMO_ROLE_PATH[role]} chrome={chrome} />
}

export function DemoRole({
  role,
  audience = 'men',
}: {
  role: UserRole
  audience?: ClientAudience
}) {
  if (role === 'client') return <DemoClient audience={audience} />
  return <DemoStaff role={role} />
}
