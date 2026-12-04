import { useEffect, useState } from 'react'
import { MEKNES_CENTER } from '../../data/shops'
import { formatDistance } from '../../logic/geo'
import { findOpenTicket, resolveFloor, visibleShops } from '../../logic/shops'
import { useApp } from '../../store/AppStore'
import { BrowseChips } from './ShopBar'

export function ClientDiscover() {
  const {
    state,
    session,
    enterShop,
    toggleFavorite,
    setClientLocation,
    focusMyTicket,
    setClientStep,
  } = useApp()
  const [locating, setLocating] = useState(false)
  const shops = visibleShops(state)
  const open = findOpenTicket(state, session?.id ?? null)
  const openShop = open ? resolveFloor(state, open.shopId) : null
  const exact = state.clientLocation?.exact === true

  function locate() {
    setLocating(true)
    if (!navigator.geolocation) {
      setClientLocation({ ...MEKNES_CENTER, exact: false })
      setLocating(false)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setClientLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          exact: true,
        })
        setLocating(false)
      },
      () => {
        setClientLocation({ ...MEKNES_CENTER, exact: false })
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30_000 },
    )
  }

  useEffect(() => {
    if (state.clientLocation) return
    locate()
  }, [])

  const firstName = session?.name?.split(' ')[0] ?? ''

  return (
    <>
      <p className="eyebrow">Meknès</p>
      <h1>Bonjour {firstName}</h1>
      <p className="lead">
        Voici les barbershops autour de vous. Entrez dans un favori, ou dans un
        salon dont la file est vide.
      </p>

      <div className="location-row">
        <p className="salon-now">
          {locating
            ? 'Recherche de votre position…'
            : exact
              ? 'Position activée. Les salons sont triés du plus proche au plus loin.'
              : 'Position approximative : centre de Meknès. Activez la localisation pour les salons vraiment proches.'}
        </p>
        <button type="button" className="btn" onClick={locate} disabled={locating}>
          {exact ? 'Actualiser ma position' : 'Me localiser'}
        </button>
      </div>

      <BrowseChips />

      {open && openShop && (
        <button type="button" className="open-ticket-card" onClick={focusMyTicket}>
          <span>Place en cours · {openShop.name}</span>
          <strong>Voir ma place</strong>
        </button>
      )}

      {shops.length === 0 && (
        <div className="panel">
          {state.shopBrowse === 'favorites'
            ? 'Aucun favori pour le moment. Touchez l’étoile d’un salon pour le retrouver ici.'
            : 'Aucun salon avec une file vide autour de vous pour le moment.'}
        </div>
      )}

      <div className="shop-grid">
        {shops.map((shop) => {
          const favorite = state.favoriteShopIds.includes(shop.id)
          const freeNames = shop.barbers
            .filter((b) => b.active && b.workStatus === 'available')
            .map((b) => b.name)
          return (
            <article key={shop.id} className="shop-card">
              <button
                type="button"
                className="shop-card-main"
                onClick={() => enterShop(shop.id)}
              >
                <span className={`status-pill ${shop.tone === 'ok' ? 'ok' : shop.tone === 'wait' ? 'wait' : 'neutral'}`}>
                  {shop.statusLabel}
                </span>
                <strong>{shop.name}</strong>
                <span className="tiny muted">
                  {shop.area} · {shop.address}
                </span>
                <span className="shop-distance">
                  À {formatDistance(shop.km)}{' '}
                  {exact ? 'de vous' : 'du centre'}
                </span>
                <span className="tiny muted">
                  {freeNames.length > 0
                    ? `${freeNames.join(', ')} libre${freeNames.length > 1 ? 's' : ''}`
                    : 'Tous les fauteuils sont pris'}
                </span>
                <span className="pick-go">Entrer</span>
              </button>
              <button
                type="button"
                className={`shop-fav ${favorite ? 'on' : ''}`}
                aria-pressed={favorite}
                aria-label={
                  favorite
                    ? `Retirer ${shop.name} des favoris`
                    : `Ajouter ${shop.name} aux favoris`
                }
                onClick={() => toggleFavorite(shop.id)}
              >
                {favorite ? '★' : '☆'}
              </button>
            </article>
          )
        })}
      </div>

      <button
        type="button"
        className="btn-ghost back-btn"
        onClick={() => setClientStep('history')}
      >
        Mes coupes passées
      </button>
    </>
  )
}
