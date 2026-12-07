import { useEffect, type ReactNode } from 'react'
import type { UserRole } from '../types'

const THEME_COLOR: Record<UserRole, string> = {
  client: '#0c0c0c',
  admin: '#0b1f33',
  barber: '#0c0c0c',
}

export function PortalFrame({
  role,
  children,
  chrome = null,
}: {
  role: UserRole
  children: ReactNode
  chrome?: ReactNode
}) {
  const themeName = role === 'client' ? 'barber' : role

  useEffect(() => {
    document.documentElement.dataset.theme = themeName
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', THEME_COLOR[role])
    return () => {
      delete document.documentElement.dataset.theme
    }
  }, [role, themeName])

  return (
    <div
      className={`portal theme-${themeName}${role === 'barber' ? ' role-barber' : ''}${chrome ? ' has-demo-chrome' : ''}`}
    >
      {chrome}
      <div className="portal-stage">{children}</div>
      <p className="app-signature">
        Made by <strong>ROYAL AMINE</strong>
      </p>
    </div>
  )
}
