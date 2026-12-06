import type { ReactNode } from 'react'
import { MenuIcon } from './MenuIcons'

type IconName =
  | 'availability'
  | 'favorites'
  | 'points'
  | 'map'
  | 'proximity'
  | 'queue'

export function MenuTile({
  icon,
  kicker,
  title,
  hint,
  onClick,
  delay = 0,
}: {
  icon: IconName
  kicker: string
  title: string
  hint: ReactNode
  onClick: () => void
  delay?: number
}) {
  return (
    <button
      type="button"
      className="home-menu-btn"
      onClick={onClick}
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className="menu-tile-top">
        <span className={`menu-icon-wrap icon-${icon}`}>
          <MenuIcon name={icon} />
        </span>
        <span className="home-menu-kicker">{kicker}</span>
      </span>
      <strong>{title}</strong>
      <span className="tiny muted">{hint}</span>
    </button>
  )
}
