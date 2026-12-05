import { useEffect, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { resolveFloor } from '../logic/shops'
import { useApp } from '../store/AppStore'
import type { UserRole } from '../types'

const THEME_COLOR: Record<UserRole, string> = {
  client: '#0c0c0c',
  admin: '#0b1f33',
  barber: '#0c0c0c',
}

const COPY: Record<UserRole, { label: string; blurb: string }> = {
  client: {
    label: 'Espace client',
    blurb: 'Localisez-vous, puis glissez ou cherchez un vrai barbershop.',
  },
  admin: {
    label: 'Espace gérant',
    blurb: 'Pilotez l’équipe, les walk-ins et la file du salon.',
  },
  barber: {
    label: 'Espace coiffeur',
    blurb: 'Votre fauteuil : appeler, servir et prévenir le suivant.',
  },
}

export function PortalFrame({
  role,
  children,
}: {
  role: UserRole
  children: ReactNode
}) {
  const { state } = useApp()
  const copy = COPY[role]
  const floor =
    role === 'client' && state.clientStep !== 'discover'
      ? resolveFloor(state, state.selectedShopId)
      : null
  const railName = floor?.name ?? (role === 'client' ? 'Autour de vous' : state.salon.name)
  const railCity = floor
    ? `${floor.area} · ${floor.city}`
    : role === 'client'
      ? 'Salons à proximité'
      : state.salon.city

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
    <div className={`portal theme-${themeName}`}>
      <aside className="portal-rail">
        <div className="rail-brand">
          <img
            className="rail-logo"
            src="/logo-avantmoi.png"
            alt="AvantMoi"
          />
          <div>
            <strong>AvantMoi</strong>
            <span>{copy.label}</span>
          </div>
        </div>

        <div className="rail-salon">
          <p className="rail-salon-name">{railName}</p>
          <p className="rail-city">{railCity}</p>
          <p className="rail-copy">{copy.blurb}</p>
        </div>

        <nav className="portal-links" aria-label="Espaces">
          <NavLink to="/client">Client</NavLink>
          <NavLink to="/admin">Admin</NavLink>
          <NavLink to="/barber1">Coiffeur</NavLink>
        </nav>
      </aside>
      <div className="portal-stage">{children}</div>
    </div>
  )
}
