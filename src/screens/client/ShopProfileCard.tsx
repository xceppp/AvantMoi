import { formatDistance, distanceKm } from '../../logic/geo'
import {
  coverHue,
  formatHours,
  shopMenuItems,
  shopMonogram,
  teamNames,
} from '../../logic/shopProfile'
import type { AppState, ClientLocation, DirectoryShop } from '../../types'

function mapsUrl(shop: DirectoryShop): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${shop.lat},${shop.lng}`
}

export function ShopProfileCard({
  shop,
  state,
  here,
  index,
  total,
  waitLabel,
  waitTone,
  favorited,
  onToggleFavorite,
  onEnter,
}: {
  shop: DirectoryShop
  state: AppState
  here: ClientLocation | null
  index: number
  total: number
  waitLabel: string | null
  waitTone: 'ok' | 'wait' | 'neutral'
  favorited: boolean
  onToggleFavorite: () => void
  onEnter: () => void
}) {
  const hue = coverHue(shop.coverSeed)
  const team = teamNames(state, shop.id)
  const hours = formatHours(shop.hours)
  const menu = shopMenuItems(shop, state)

  return (
    <article className="shop-card swipe-card on shop-profile">
      <div
        className="shop-cover"
        style={{
          background: `
            radial-gradient(circle at 18% 20%, rgba(255,255,255,0.28), transparent 42%),
            linear-gradient(145deg, hsl(${hue} 42% 22%) 0%, hsl(${(hue + 38) % 360} 48% 34%) 55%, hsl(${(hue + 70) % 360} 35% 16%) 100%)
          `,
        }}
      >
        <span className="shop-cover-mono" aria-hidden>
          {shopMonogram(shop.name)}
        </span>
        <button
          type="button"
          className={`shop-fav on-cover ${favorited ? 'on' : ''}`}
          aria-pressed={favorited}
          aria-label={
            favorited
              ? `Retirer ${shop.name} des favoris`
              : `Ajouter ${shop.name} aux favoris`
          }
          onClick={onToggleFavorite}
        >
          {favorited ? '★' : '☆'}
        </button>
        <div className="shop-cover-meta">
          <span className="tiny">
            {index + 1} / {total}
          </span>
          {waitLabel && (
            <span className={`status-pill ${waitTone} on-dark`}>{waitLabel}</span>
          )}
          {shop.live && (
            <span className="status-pill ok on-dark">File en direct</span>
          )}
        </div>
      </div>

      <div className="shop-card-main">
        <strong>{shop.name}</strong>
        <span className="tiny muted">
          {[shop.area, shop.city, shop.address].filter(Boolean).join(' · ')}
        </span>
        {here && (
          <span className="shop-distance">
            À {formatDistance(distanceKm(here, shop))}{' '}
            {here.exact ? 'de vous' : 'de ce lieu'}
          </span>
        )}

        <p className="shop-desc">{shop.description}</p>

        <div className="shop-tag-row">
          {shop.tags.slice(0, 4).map((tag) => (
            <span key={tag} className="shop-tag">
              {tag}
            </span>
          ))}
          {shop.chairCount != null && (
            <span className="shop-tag">
              {shop.chairCount} fauteuil{shop.chairCount > 1 ? 's' : ''}
            </span>
          )}
        </div>

        <div className="shop-meta-grid">
          <div>
            <span className="tiny muted">Horaires</span>
            <strong className="shop-meta-value">{hours}</strong>
          </div>
          <div>
            <span className="tiny muted">Tarifs</span>
            <strong className="shop-meta-value">à partir de 50 MAD</strong>
          </div>
        </div>

        <div className="shop-menu">
          <div className="shop-menu-head">
            <span className="tiny muted">Menu</span>
            <span className="tiny muted">{menu.length} service{menu.length > 1 ? 's' : ''}</span>
          </div>
          <ul className="shop-menu-list">
            {menu.map((item) => (
              <li key={item.name} className="shop-menu-row">
                <div>
                  <strong>{item.name}</strong>
                  {item.durationMinutes != null && (
                    <span className="tiny muted">
                      ~{item.durationMinutes} min
                    </span>
                  )}
                </div>
                <span className="shop-menu-price">
                  {item.priceMad != null ? `${item.priceMad} MAD` : '—'}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {team.length > 0 && (
          <div className="shop-team">
            <span className="tiny muted">Équipe</span>
            <div className="shop-team-row">
              {team.map((name) => (
                <span key={name} className="shop-team-chip">
                  {name}
                </span>
              ))}
            </div>
          </div>
        )}

        <span className="shop-actions">
          {shop.live && (
            <button type="button" className="btn" onClick={onEnter}>
              Prendre une place
            </button>
          )}
          <a
            className="btn btn-ghost"
            href={mapsUrl(shop)}
            target="_blank"
            rel="noreferrer"
          >
            Y aller
          </a>
          {shop.phone && (
            <a
              className="btn btn-ghost"
              href={`tel:${shop.phone.replace(/\s/g, '')}`}
            >
              Appeler
            </a>
          )}
          {shop.website && (
            <a
              className="btn btn-ghost"
              href={shop.website}
              target="_blank"
              rel="noreferrer"
            >
              Site
            </a>
          )}
        </span>
      </div>
    </article>
  )
}
