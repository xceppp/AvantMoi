import { BackArrow } from '../../components/BackArrow'
import { distanceKm, formatDistance } from '../../logic/geo'
import {
  findOpenTicket,
  resolveFloor,
  shopStatusLabel,
  shopTone,
  visibleShops,
} from '../../logic/shops'
import { useApp } from '../../store/AppStore'
import type { ShopBrowse } from '../../types'

const FILTERS: { id: ShopBrowse; label: string }[] = [
  { id: 'nearby', label: 'Autour de moi' },
  { id: 'favorites', label: 'Mes favoris' },
  { id: 'empty', label: 'Files vides' },
]

export function BrowseChips() {
  const { state, setShopBrowse } = useApp()
  return (
    <div className="barber-picks" role="tablist" aria-label="Quels salons">
      {FILTERS.map((filter) => (
        <button
          key={filter.id}
          type="button"
          role="tab"
          aria-selected={state.shopBrowse === filter.id}
          className={`chip ${state.shopBrowse === filter.id ? 'active' : ''}`}
          onClick={() => setShopBrowse(filter.id)}
        >
          {filter.label}
        </button>
      ))}
    </div>
  )
}

export function ShopBar() {
  const { state, session, leaveShop, toggleFavorite, enterShop, focusMyTicket } =
    useApp()
  const openTicket = findOpenTicket(state, session?.id ?? null)
  const locked = Boolean(openTicket)
  const listed = visibleShops(state)
  const selected = resolveFloor(state, state.selectedShopId)
  const origin = state.clientLocation
  const shops =
    selected && !listed.some((shop) => shop.id === selected.id)
      ? [
          {
            ...selected,
            km: origin ? distanceKm(origin, selected) : 0,
            statusLabel: shopStatusLabel(selected),
            tone: shopTone(selected),
          },
          ...listed,
        ]
      : listed
  const current = locked
    ? resolveFloor(state, openTicket!.shopId)
    : shops.find((shop) => shop.id === state.selectedShopId) ?? selected
  const favorite = current
    ? state.favoriteShopIds.includes(current.id)
    : false
  const distanceFrom = state.clientLocation?.exact
    ? 'de vous'
    : state.clientLocation
      ? 'de ce lieu'
      : ''
  const km =
    current && origin ? distanceKm(origin, current) : null

  return (
    <div className="shop-bar">
      <div className="shop-bar-top">
        {locked ? (
          <BackArrow onClick={focusMyTicket} label="Ma place" />
        ) : (
          <BackArrow onClick={leaveShop} label="Retour aux salons" />
        )}
        {current && !locked && (
          <button
            type="button"
            className={`shop-fav ${favorite ? 'on' : ''}`}
            aria-pressed={favorite}
            onClick={() => toggleFavorite(current.id)}
          >
            {favorite ? '★ Favori' : '☆ Favori'}
          </button>
        )}
      </div>
      {current && (
        <div>
          <strong>{current.name}</strong>
          <div className="tiny muted">
            {current.area} · {current.address}
            {km != null && distanceFrom
              ? ` · à ${formatDistance(km)} ${distanceFrom}`
              : ''}
          </div>
          {locked && (
            <p className="shop-lock-note tiny muted">
              Place en cours — les autres salons sont masqués jusqu’à la fin
              ou l’annulation.
            </p>
          )}
        </div>
      )}
      {!locked && (
        <>
          <BrowseChips />
          <div className="shop-hop">
            {shops.map((shop) => (
              <button
                key={shop.id}
                type="button"
                className={shop.id === state.selectedShopId ? 'on' : ''}
                onClick={() => enterShop(shop.id)}
              >
                <span>{shop.name}</span>
                <small>{shop.tone === 'ok' ? 'Libre' : shop.statusLabel}</small>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
