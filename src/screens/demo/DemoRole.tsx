import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { PortalFrame } from '../../components/PortalFrame'
import { useApp } from '../../store/AppStore'
import type { UserRole } from '../../types'
import { RolePortal } from '../RolePortal'
import { DemoChrome } from './DemoChrome'
import { DEMO_HUB, DEMO_ROLE_PATH } from './demoPaths'

export function DemoRole({ role }: { role: UserRole }) {
  const { session, switchDemoRole } = useApp()
  const navigate = useNavigate()
  const previousId = useRef<string | null | undefined>(undefined)

  useEffect(() => {
    if (previousId.current && !session) {
      navigate(DEMO_HUB, { replace: true })
      return
    }
    previousId.current = session?.id ?? null
    if (!session || session.role !== role) switchDemoRole(role)
  }, [navigate, role, session, switchDemoRole])

  const chrome = <DemoChrome active={role} />

  if (!session || session.role !== role) {
    return (
      <PortalFrame role={role}>
        {chrome}
        <div className="portal-loading">Ouverture de l’espace…</div>
      </PortalFrame>
    )
  }

  return (
    <RolePortal
      role={role}
      portalLabel={DEMO_ROLE_PATH[role]}
      homes={DEMO_ROLE_PATH}
      chrome={chrome}
    />
  )
}
