import { useContext } from 'react'
import { Link } from 'react-router-dom'
import { ClientAudienceContext, audienceBase } from '../screens/client/audience'
import { useApp } from '../store/AppStore'

const HOME: Record<string, string> = {
  client: '/client',
  admin: '/admin',
  barber: '/barber1',
}

const DEMO_HOME: Record<string, string> = {
  client: '/demo/client',
  admin: '/demo/admin',
  barber: '/demo/barber',
}

/** Logo AvantMoi → accueil de l’espace courant. */
export function TopbarBrand({ title }: { title?: string }) {
  const { session, demoMode, leaveShop, closeAccountProfile } = useApp()
  const audience = useContext(ClientAudienceContext)
  const homes = demoMode ? DEMO_HOME : HOME
  const fallback = demoMode ? '/demo' : '/client'
  const to =
    audience && session?.role === 'client'
      ? audienceBase(audience, demoMode)
      : session
        ? (homes[session.role] ?? fallback)
        : fallback

  function goMain() {
    closeAccountProfile()
    if (session?.role === 'client') leaveShop()
  }

  return (
    <Link
      to={to}
      className="topbar-brand"
      onClick={goMain}
      aria-label="AvantMoi — accueil"
    >
      <img
        className="topbar-logo"
        src="/logo-avantmoi.png"
        alt="AvantMoi"
      />
      {title ? <strong>{title}</strong> : null}
    </Link>
  )
}
