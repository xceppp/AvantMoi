import { Link } from 'react-router-dom'
import { useApp } from '../store/AppStore'

const HOME: Record<string, string> = {
  client: '/client',
  admin: '/admin',
  barber: '/barber1',
}

/** Logo AvantMoi → accueil de l’espace courant. */
export function TopbarBrand({ title }: { title?: string }) {
  const { session, leaveShop, closeAccountProfile } = useApp()
  const to = session ? (HOME[session.role] ?? '/client') : '/client'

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
