import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { BackArrow, CircleArrow } from '../../components/BackArrow'
import { MenuTile } from '../../components/MenuTile'
import { distanceKm } from '../../logic/geo'
import { useNavigate } from 'react-router-dom'
import { mergeDirectoryWithFloors } from '../../logic/shopProfile'
import { fetchNearbyBarbers, geocodePlace } from '../../services/osmPlaces'
import { useApp } from '../../store/AppStore'
import type { DirectoryShop } from '../../types'
import { ShopMap } from './ShopMap'
import { ShopProfileCard } from './ShopProfileCard'
import { PlaceBanner } from './salons/PlaceBanner'
import { SalonDirectory } from './salons/SalonDirectory'
import { useClientBase } from './salons/paths'
import { GuideTour, replayGuide, type GuideStep } from '../../components/GuideTour'
import { AUDIENCE, useClientAudience, type ClientAudience } from './audience'

type MenuSection = 'home' | 'availability'

const HOME_GUIDE_ID = 'home'

function homeGuide(audience: ClientAudience): GuideStep[] {
  const place = audience === 'women' ? 'la bienvenue' : 'le bienvenu'
  return [
    {
      title: `Soyez ${place} sur AvantMoi`,
      text: 'Voici en quelques secondes comment prendre votre place sans attendre au salon. Vous pouvez passer ce guide à tout moment.',
    },
    {
      target: '[data-guide="salons"] .salon-card',
      title: 'Touchez un salon',
      text: 'Chaque carte est un salon. Touchez-la pour voir ses services, son équipe et sa file en direct.',
    },
    {
      target: '[data-guide="status"]',
      title: 'L’attente en un coup d’œil',
      text: 'Ici : le nombre de personnes devant vous, ou « Disponible maintenant » quand un fauteuil est libre.',
    },
    {
      target: '[data-guide="filters"]',
      title: 'Filtrer par service',
      text: 'Gardez seulement les salons qui proposent le service voulu.',
    },
    {
      target: '[data-guide="points"]',
      title: 'Vos points fidélité',
      text: 'Chaque passage vous rapporte des points, échangeables contre des extras dans les salons.',
    },
    {
      target: '.app-topbar .profile-dot',
      title: 'Votre profil',
      text: 'Ce rond ouvre votre profil : historique, points et déconnexion.',
    },
  ]
}
type AvailMode = 'map' | 'proximity' | 'availability'

/** Les salons qui ont une file AvantMoi passent devant. */
function availabilityScore(shop: DirectoryShop): number {
  return shop.live ? 1 : 0
}

function shopWaitLabel(shop: DirectoryShop): string | null {
  return shop.live ? null : 'Pas encore sur AvantMoi'
}

export function ClientDiscover() {
  const {
    state,
    session,
    toggleFavorite,
    setClientLocation,
    setDirectory,
    setShopBrowse,
    openClientProfile,
    demoMode,
  } = useApp()
  const navigate = useNavigate()
  const base = useClientBase()
  const audience = useClientAudience()
  const [section, setSection] = useState<MenuSection>('home')
  const [availMode, setAvailMode] = useState<AvailMode | null>(null)
  const [phase, setPhase] = useState<
    'idle' | 'locating' | 'loading' | 'ready' | 'error'
  >('idle')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const here = state.clientLocation
  const firstName = session?.name?.split(' ')[0] ?? ''

  const profiledDirectory = useMemo(
    () => mergeDirectoryWithFloors(state.directory, state),
    [state],
  )

  const shops = useMemo(() => {
    const origin = here ?? { lat: 0, lng: 0 }
    const needle = query.trim().toLowerCase()
    let list = profiledDirectory
    if (needle && section === 'availability') {
      list = list.filter((shop) =>
        `${shop.name} ${shop.address} ${shop.area} ${shop.city} ${shop.description}`
          .toLowerCase()
          .includes(needle),
      )
    }
    const sorted = [...list]
    if (section === 'availability' && availMode === 'availability') {
      sorted.sort(
        (a, b) =>
          availabilityScore(b) - availabilityScore(a) ||
          (here ? distanceKm(origin, a) - distanceKm(origin, b) : 0),
      )
    } else {
      sorted.sort((a, b) =>
        here ? distanceKm(origin, a) - distanceKm(origin, b) : 0,
      )
    }
    return sorted
  }, [
    availMode,
    here,
    profiledDirectory,
    query,
    section,
  ])

  async function loadAround(lat: number, lng: number) {
    setPhase('loading')
    setNotice('')
    try {
      const found = await fetchNearbyBarbers(lat, lng)
      setDirectory(mergeDirectoryWithFloors(found, state))
      setPhase('ready')
      setActiveId(null)
      if (found.length === 0) {
        setNotice(
          'Aucun barbershop répertorié dans ce rayon. Cherchez une ville ou un quartier.',
        )
      }
    } catch {
      setPhase('error')
      setNotice(
        'Les salons réels n’ont pas pu être chargés. Réessayez dans un instant.',
      )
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

  function openMap() {
    setSection('availability')
    setAvailMode(null)
    setShopBrowse('nearby')
    if (phase !== 'idle') return
    if (demoMode) setPhase('ready')
    else if (!here) locate()
    else if (state.directory.length === 0) void loadAround(here.lat, here.lng)
    else setPhase('ready')
  }

  async function searchPlace(event: FormEvent) {
    event.preventDefault()
    const text = query.trim()
    if (!text) return
    const named = state.directory.some((shop) =>
      shop.name.toLowerCase().includes(text.toLowerCase()),
    )
    if (named) {
      const match = shops.find((shop) =>
        shop.name.toLowerCase().includes(text.toLowerCase()),
      )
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
    const current = Math.max(
      0,
      shops.findIndex((shop) => shop.id === activeId),
    )
    const next = (current + delta + shops.length) % shops.length
    focusShop(shops[next].id)
  }

  function goHomeMenu() {
    setSection('home')
    setAvailMode(null)
  }

  const activeIndex = Math.max(
    0,
    shops.findIndex((shop) => shop.id === activeId),
  )
  const activeShop = shops[activeIndex] ?? null
  const waitLabel = activeShop ? shopWaitLabel(activeShop) : null
  const waitTone = 'neutral' as const

  const statusLine =
    demoMode && !here
      ? 'File de démonstration. Atlas est déjà dans la liste, sans GPS. La carte se lance si vous vous localisez ou si vous cherchez un lieu.'
      : phase === 'locating'
      ? 'Lecture de votre position réelle…'
      : phase === 'loading'
        ? 'Recherche des barbershops autour de ce point…'
        : availMode === 'availability'
          ? 'Triés par file libre d’abord, puis par attente.'
          : availMode === 'proximity'
            ? 'Du plus proche au plus loin.'
            : here?.exact
              ? 'Position GPS activée. Explorez la carte.'
              : here
                ? `Autour de ${here.label}.`
                : 'Activez la localisation, ou cherchez une ville.'

  if (section === 'home') {
    return (
      <div className="screen-enter">
        <div className="home-hero">
          <p className="eyebrow">Espace {AUDIENCE[audience].label}</p>
          <h1>Bonjour {firstName}</h1>
          <p className="lead">Choisissez un salon et prenez votre place dans la file.</p>
          <button
            type="button"
            className="guide-replay"
            onClick={() => replayGuide(HOME_GUIDE_ID)}
          >
            Revoir le guide
          </button>
        </div>

        <PlaceBanner />

        <SalonDirectory />

        <nav className="home-menu" aria-label="Menu principal">
          <MenuTile
            icon="points"
            kicker="Fidélité"
            title="Mes points"
            hint={
              (session?.loyaltyPoints ?? 0) > 0
                ? `${session?.loyaltyPoints} pts · extras des salons`
                : 'Des points à chaque passage · extras dès 10 pts'
            }
            delay={40}
            data-guide="points"
            onClick={() => openClientProfile('rewards')}
          />
          {audience === 'men' && (
            <MenuTile
              icon="availability"
              kicker="Autour de vous"
              title="Carte des barbershops"
              hint="Les barbershops du quartier, sur AvantMoi ou non"
              delay={110}
              onClick={openMap}
            />
          )}
        </nav>

        <GuideTour id={HOME_GUIDE_ID} steps={homeGuide(audience)} />
      </div>
    )
  }

  if (section === 'availability' && !availMode) {
    return (
      <div className="screen-enter">
        <BackArrow onClick={goHomeMenu} label="Retour au menu" />
        <div className="home-hero compact">
          <p className="eyebrow">Disponibilité</p>
          <h1>Comment chercher ?</h1>
          <p className="lead">
            Carte, distance, ou salons les plus libres — une vue à la fois.
          </p>
        </div>

        <nav className="home-menu" aria-label="Modes disponibilité">
          <MenuTile
            icon="map"
            kicker="Carte"
            title="Par carte"
            hint="Voir les salons sur la carte et toucher un pin"
            delay={40}
            onClick={() => setAvailMode('map')}
          />
          <MenuTile
            icon="proximity"
            kicker="Distance"
            title="Par proximité"
            hint="Du plus proche au plus loin de votre position"
            delay={110}
            onClick={() => setAvailMode('proximity')}
          />
          <MenuTile
            icon="queue"
            kicker="File"
            title="Par disponibilité"
            hint="Salons avec file libre / en direct en premier"
            delay={180}
            onClick={() => setAvailMode('availability')}
          />
        </nav>
      </div>
    )
  }

  const sectionTitle =
    availMode === 'map'
      ? 'Par carte'
      : availMode === 'proximity'
        ? 'Par proximité'
        : 'Par disponibilité'

  const sectionLead =
    availMode === 'map'
      ? 'Touchez un salon sur la carte, puis prenez une place si la file est en direct.'
      : availMode === 'proximity'
        ? 'Liste ordonnée par distance. Localisez-vous pour un tri précis.'
        : 'Les salons avec fauteuil libre ou file en direct montent en tête.'

  return (
    <div className="screen-enter">
      <BackArrow onClick={() => setAvailMode(null)} label="Retour aux modes" />

      <div className="home-hero compact">
        <p className="eyebrow">
          {here?.exact ? 'Autour de vous' : (here?.label ?? 'Salons')}
        </p>
        <h1>{sectionTitle}</h1>
        <p className="lead">{sectionLead}</p>
      </div>

      {section === 'availability' && (
        <>
          <div className="barber-picks" role="tablist" aria-label="Mode">
            <button
              type="button"
              role="tab"
              className={`chip ${availMode === 'map' ? 'active' : ''}`}
              aria-selected={availMode === 'map'}
              onClick={() => setAvailMode('map')}
            >
              Carte
            </button>
            <button
              type="button"
              role="tab"
              className={`chip ${availMode === 'proximity' ? 'active' : ''}`}
              aria-selected={availMode === 'proximity'}
              onClick={() => setAvailMode('proximity')}
            >
              Proximité
            </button>
            <button
              type="button"
              role="tab"
              className={`chip ${availMode === 'availability' ? 'active' : ''}`}
              aria-selected={availMode === 'availability'}
              onClick={() => setAvailMode('availability')}
            >
              Dispo
            </button>
          </div>

          <div className="location-row">
            <p className="salon-now">{notice || statusLine}</p>
            <button
              type="button"
              className="btn"
              onClick={locate}
              disabled={phase === 'locating' || phase === 'loading'}
            >
              {here?.exact ? 'Actualiser ma position' : 'Me localiser'}
            </button>
          </div>

          {(availMode === 'proximity' || availMode === 'map') && (
            <form className="shop-search" onSubmit={searchPlace}>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Salon, quartier ou ville"
                aria-label="Chercher un salon ou un lieu"
              />
              <button
                type="submit"
                className="btn"
                disabled={searching || phase === 'loading'}
              >
                {searching ? '…' : 'Chercher'}
              </button>
            </form>
          )}
        </>
      )}

      <PlaceBanner />

      {here &&
        section === 'availability' &&
        availMode === 'map' && (
          <ShopMap
            here={here}
            shops={shops}
            activeId={activeId}
            onPick={focusShop}
          />
        )}

      {shops.length === 0 && phase === 'ready' && (
        <div className="panel">
          {query.trim()
            ? 'Aucun salon ne correspond. Entrée cherche aussi un lieu.'
            : 'Aucun barbershop trouvé ici.'}
        </div>
      )}

      {activeShop && (
        <div className="shop-pager">
          <CircleArrow
            direction="left"
            label="Salon précédent"
            onClick={() => stepShop(-1)}
            disabled={shops.length < 2}
          />
          <ShopProfileCard
            shop={activeShop}
            state={state}
            here={here}
            index={activeIndex}
            total={shops.length}
            waitLabel={waitLabel}
            waitTone={waitTone}
            favorited={state.favoriteShopIds.includes(activeShop.id)}
            onToggleFavorite={() => toggleFavorite(activeShop.id)}
            onEnter={() => navigate(`${base}/salon/${activeShop.id}`)}
          />
          <CircleArrow
            direction="right"
            label="Salon suivant"
            onClick={() => stepShop(1)}
            disabled={shops.length < 2}
          />
        </div>
      )}
    </div>
  )
}
