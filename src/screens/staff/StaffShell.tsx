import type { ReactNode } from 'react'
import { TopbarBrand } from '../../components/TopbarBrand'

export function StaffShell({
  children,
  onLogout,
}: {
  children: ReactNode
  onLogout?: () => void
}) {
  return (
    <div className="app-screen">
      <header className="app-topbar">
        <span className="topbar-spacer" />
        <TopbarBrand />
        {onLogout ? (
          <button type="button" className="topbar-logout" onClick={onLogout}>
            Déconnexion
          </button>
        ) : (
          <span className="topbar-spacer" />
        )}
      </header>
      <div className="app-content">{children}</div>
    </div>
  )
}
