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
  'data-guide': guide,
}: {
  icon: IconName
  kicker: string
  title: string
  hint: ReactNode
  onClick: () => void
  delay?: number
  'data-guide'?: string
}) {
  return (
    <button
      type="button"
      data-guide={guide}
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
