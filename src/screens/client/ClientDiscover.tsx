import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { formatDistance, distanceKm } from '../../logic/geo'
import { findOpenTicket, resolveFloor } from '../../logic/shops'
import { fetchNearbyBarbers, geocodePlace } from '../../services/osmPlaces'
import { useApp } from '../../store/AppStore'
import type { DirectoryShop } from '../../types'
import { ShopMap } from './ShopMap'

function mapsUrl(shop: DirectoryShop): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${shop.lat},${shop.lng}`
}

export function ClientDiscover() {
  const {
    state,
    session,
    enterShop,
    toggleFavorite,
    setClientLocation,
    setDirectory,
    focusMyTicket,
    setClientStep,
    setShopBrowse,
  } = useApp()
  const [phase, setPhase] = useState<'idle' | 'locating' | 'loading' | 'ready' | 'error'>(
    'idle',
  )
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const open = findOpenTicket(state, session?.id ?? null)
  const openShop = open ? resolveFloor(state, open.shopId) : null
  const here = state.clientLocation
  const firstName = session?.name?.split(' ')[0] ?? ''

  const shops = useMemo(() => {
    const origin = here ?? { lat: 0, lng: 0 }
    const needle = query.trim().toLowerCase()
    let list = state.directory
    if (state.shopBrowse === 'favorites') {
      list = list.filter((shop) => state.favoriteShopIds.includes(shop.id))
    }
    if (needle) {
      list = list.filter((shop) =>
        `${shop.name} ${shop.address} ${shop.area}`.toLowerCase().includes(needle),
      )
    }
    return [...list].sort((a, b) =>
      here ? distanceKm(origin, a) - distanceKm(origin, b) : 0,
    )
  }, [here, query, state.directory, state.favoriteShopIds, state.shopBrowse])

  async function loadAround(lat: number, lng: number) {
    setPhase('loading')
    setNotice('')
    try {
      const found = await fetchNearbyBarbers(lat, lng)
      setDirectory(found)
      setPhase('ready')
      setActiveId(null)
      if (found.length === 0) {
        setNotice('Aucun barbershop répertorié dans ce rayon. Cherchez une ville ou un quartier.')
      }
    } catch {
      setPhase('error')
      setNotice('Les salons réels n’ont pas pu être chargés. Réessayez dans un instant.')
    }
  }

  function locate() {
    setPhase('locating')
    setNotice('')
    if (!navigator.geolocation) {
      setPhase('error')
      setNotice('Cet appareil ne donne pas la position. Cherchez un lieu.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          exact: true,
          label: 'Votre position',
        }
        setClientLocation(next)
        void loadAround(next.lat, next.lng)
      },
      (err) => {
        setPhase('error')
        setNotice(
          err.code === err.PERMISSION_DENIED
            ? 'La localisation a été refusée. Autorisez-la, ou cherchez un quartier.'
            : err.code === err.TIMEOUT
              ? 'La position a mis trop de temps. Réessayez, ou cherchez un lieu.'
              : 'La position réelle est indisponible sur cet appareil.',
        )
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    )
  }

  useEffect(() => {
    if (!here) {
      locate()
      return
    }
    if (state.directory.length === 0) void loadAround(here.lat, here.lng)
    else setPhase('ready')
  }, [])

  async function searchPlace(event: FormEvent) {
    event.preventDefault()
    const text = query.trim()
    if (!text) return
    const named = state.directory.some((shop) =>
      shop.name.toLowerCase().includes(text.toLowerCase()),
    )
    if (named) {
      const match = shops.find((shop) => shop.name.toLowerCase().includes(text.toLowerCase()))
      if (match) focusShop(match.id)
      return
    }
    setSearching(true)
    setNotice('')
    try {
      const hit = await geocodePlace(text)
      if (!hit) {
        setNotice('Aucun lieu ne correspond. Essayez une ville ou une adresse.')
        return
      }
      setClientLocation({ ...hit, exact: false })
      setQuery('')
      await loadAround(hit.lat, hit.lng)
    } catch {
      setNotice('La recherche du lieu a échoué. Réessayez.')
    } finally {
      setSearching(false)
    }
  }

  useEffect(() => {
    if (shops.length === 0) return
    if (activeId && shops.some((shop) => shop.id === activeId)) return
    setActiveId(shops[0].id)
  }, [shops, activeId])

  function focusShop(id: string) {
    setActiveId(id)
  }

  function stepShop(delta: number) {
    if (shops.length === 0) return
    const current = Math.max(0, shops.findIndex((shop) => shop.id === activeId))
    const next = (current + delta + shops.length) % shops.length
    focusShop(shops[next].id)
  }

  const activeIndex = Math.max(0, shops.findIndex((shop) => shop.id === activeId))
  const activeShop = shops[activeIndex] ?? null

  const statusLine =
    phase === 'locating'
      ? 'Lecture de votre position réelle…'
      : phase === 'loading'
        ? 'Recherche des barbershops autour de ce point…'
        : here?.exact
          ? 'Position GPS activée. Les salons viennent d’OpenStreetMap, du plus proche au plus loin.'
          : here
            ? `Autour de ${here.label}. Les salons viennent d’OpenStreetMap.`
            : 'Activez la localisation, ou cherchez une ville.'

  return (
    <>
      <p className="eyebrow">{here?.exact ? 'Autour de vous' : here?.label ?? 'Salons réels'}</p>
      <h1>Bonjour {firstName}</h1>
      <p className="lead">
        Les flèches passent d’un salon à l’autre. Cherchez aussi un quartier ou une ville.
        Barbershop Atlas est le seul dont la file est en direct.
      </p>

      <div className="location-row">
        <p className="salon-now">{notice || statusLine}</p>
        <button type="button" className="btn" onClick={locate} disabled={phase === 'locating' || phase === 'loading'}>
          {here?.exact ? 'Actualiser ma position' : 'Me localiser'}
        </button>
      </div>

      <form className="shop-search" onSubmit={searchPlace}>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Salon, quartier ou ville"
          aria-label="Chercher un salon ou un lieu"
        />
        <button type="submit" className="btn" disabled={searching || phase === 'loading'}>
          {searching ? '…' : 'Chercher'}
        </button>
      </form>

      <div className="barber-picks" role="tablist" aria-label="Quels salons">
        <button
          type="button"
          role="tab"
          className={`chip ${state.shopBrowse !== 'favorites' ? 'active' : ''}`}
          aria-selected={state.shopBrowse !== 'favorites'}
          onClick={() => setShopBrowse('nearby')}
        >
          Autour de moi
        </button>
        <button
          type="button"
          role="tab"
          className={`chip ${state.shopBrowse === 'favorites' ? 'active' : ''}`}
          aria-selected={state.shopBrowse === 'favorites'}
          onClick={() => setShopBrowse('favorites')}
        >
          Mes favoris
        </button>
      </div>

      {here && (
        <ShopMap
          here={here}
          shops={shops}
          activeId={activeId}
          onPick={focusShop}
        />
      )}

      {open && openShop && (
        <button type="button" className="open-ticket-card" onClick={focusMyTicket}>
          <span>Place en cours · {openShop.name}</span>
          <strong>Voir ma place</strong>
        </button>
      )}

      {shops.length === 0 && phase === 'ready' && (
        <div className="panel">
          {state.shopBrowse === 'favorites'
            ? 'Aucun favori pour le moment. Touchez l’étoile d’un salon pour le retrouver ici.'
            : query.trim()
              ? 'Aucun salon ne correspond. Entrée cherche aussi un lieu.'
              : 'Aucun barbershop trouvé ici.'}
        </div>
      )}

      {activeShop && (
        <div className="shop-pager">
          <button
            type="button"
            className="shop-pager-arrow"
            aria-label="Salon précédent"
            onClick={() => stepShop(-1)}
          >
            ←
          </button>
        <article className="shop-card swipe-card on">
          <button
            type="button"
            className={`shop-fav ${state.favoriteShopIds.includes(activeShop.id) ? 'on' : ''}`}
            aria-pressed={state.favoriteShopIds.includes(activeShop.id)}
            aria-label={
              state.favoriteShopIds.includes(activeShop.id)
                ? `Retirer ${activeShop.name} des favoris`
                : `Ajouter ${activeShop.name} aux favoris`
            }
            onClick={() => toggleFavorite(activeShop.id)}
          >
            {state.favoriteShopIds.includes(activeShop.id) ? '★' : '☆'}
          </button>
          <div className="shop-card-main">
            <span className="tiny muted">
              {activeIndex + 1} / {shops.length}
            </span>
            {activeShop.live && <span className="status-pill ok">File en direct</span>}
            <strong>{activeShop.name}</strong>
            <span className="tiny muted">
              {[activeShop.area, activeShop.address].filter(Boolean).join(' · ')}
            </span>
            {here && (
              <span className="shop-distance">
                À {formatDistance(distanceKm(here, activeShop))}{' '}
                {here.exact ? 'de vous' : 'de ce lieu'}
              </span>
            )}
            {activeShop.hours && <span className="tiny muted">{activeShop.hours}</span>}
            <span className="shop-actions">
              {activeShop.live && (
                <button type="button" className="btn" onClick={() => enterShop(activeShop.id)}>
                  Prendre une place
                </button>
              )}
              <a className="btn btn-ghost" href={mapsUrl(activeShop)} target="_blank" rel="noreferrer">
                Y aller
              </a>
              {activeShop.phone && (
                <a className="btn btn-ghost" href={`tel:${activeShop.phone.replace(/\s/g, '')}`}>
                  Appeler
                </a>
              )}
            </span>
          </div>
        </article>
          <button
            type="button"
            className="shop-pager-arrow"
            aria-label="Salon suivant"
            onClick={() => stepShop(1)}
          >
            →
          </button>
        </div>
      )}

      <button type="button" className="btn-ghost back-btn" onClick={() => setClientStep('history')}>
        Mes coupes passées
      </button>
    </>
  )
}
