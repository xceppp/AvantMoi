import { useEffect, useRef, useState, type TouchEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../store/AppStore'
import { DEMO_MENU, DEMO_ROLE_PATH } from './demoPaths'
import {
  SLIDE_COUNT,
  readSlide,
  writeGuide,
  writeSlide,
} from './demoGuide'

const SHOTS = [
  {
    src: '/demo/client.png',
    label: 'Client',
    position: 'top',
    alt: 'Place d’Inès chez Atlas : coupe homme, premier coiffeur libre, 5 à 10 minutes.',
  },
  {
    src: '/demo/coiffeur.png',
    label: 'Coiffeur',
    position: 'top',
    alt: 'Youssef voit le ticket d’Inès et peut prévenir le prochain client.',
  },
  {
    src: '/demo/gerant.png',
    label: 'Gérant',
    position: 'bottom',
    alt: 'Salma retrouve Inès dans la même file, inscrite depuis l’application.',
  },
] as const

export function DemoSlides() {
  const navigate = useNavigate()
  const { resetDemo } = useApp()
  const deckRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(readSlide)
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null)

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    const previous = meta?.getAttribute('content')
    meta?.setAttribute('content', '#ffffff')
    deckRef.current?.focus()
    return () => {
      if (previous) meta?.setAttribute('content', previous)
    }
  }, [])

  function go(next: number) {
    const clamped = Math.max(0, Math.min(SLIDE_COUNT - 1, next))
    setIndex(clamped)
    writeSlide(clamped)
  }

  function shift(delta: number) {
    setIndex((current) => {
      const next = Math.max(0, Math.min(SLIDE_COUNT - 1, current + delta))
      writeSlide(next)
      return next
    })
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const tag = (event.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        shift(1)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        shift(-1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function openMenu() {
    navigate(DEMO_MENU)
  }

  function startVisit() {
    resetDemo()
    writeGuide(0)
    writeSlide(SLIDE_COUNT - 1)
    navigate(DEMO_ROLE_PATH.client)
  }

  function onTouchStart(event: TouchEvent<HTMLDivElement>) {
    const touch = event.changedTouches[0]
    if (!touch) return
    swipe.current = { x: touch.clientX, y: touch.clientY, id: touch.identifier }
  }

  function onTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = swipe.current
    swipe.current = null
    if (!start) return
    const touch =
      Array.from(event.changedTouches).find((item) => item.identifier === start.id) ??
      event.changedTouches[0]
    if (!touch) return
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return
    shift(dx < 0 ? 1 : -1)
  }

  return (
    <div
      className="deck"
      ref={deckRef}
      tabIndex={-1}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onTouchCancel={() => {
        swipe.current = null
      }}
    >
      <div className="deck-pole" aria-hidden="true" />
      <header className="deck-top">
        <img className="deck-logo" src="/logo-avantmoi.png" alt="AvantMoi" />
        <button type="button" className="deck-skip" onClick={openMenu}>
          Passer la présentation
        </button>
      </header>

      <div className="deck-body">
        <article
          className="deck-slide"
          key={index}
          aria-roledescription="diapositive"
          aria-label={`${index + 1} sur ${SLIDE_COUNT}`}
        >
          {index === 0 ? <Welcome onNext={() => go(1)} onSkip={openMenu} /> : null}
          {index === 1 ? <WaitSlide /> : null}
          {index === 2 ? <QueueSlide /> : null}
          {index === 3 ? (
            <TestSlide onVisit={startVisit} onMenu={openMenu} />
          ) : null}
        </article>
      </div>

      <footer className="deck-nav">
        <button type="button" onClick={() => go(index - 1)} disabled={index === 0}>
          Précédent
        </button>
        <p aria-live="polite">
          {index + 1} / {SLIDE_COUNT}
        </p>
        <button
          type="button"
          onClick={() => go(index + 1)}
          disabled={index === SLIDE_COUNT - 1}
        >
          Suivant
        </button>
      </footer>
    </div>
  )
}

function Welcome({
  onNext,
  onSkip,
}: {
  onNext: () => void
  onSkip: () => void
}) {
  return (
    <div className="deck-copy">
      <p className="deck-kicker">Projet de marketing mobile</p>
      <h1>Bienvenue, Madame Slimani</h1>
      <p>
        Nous vous invitons à découvrir AvantMoi, notre projet de marketing
        mobile. Vous pouvez suivre la présentation ou tester directement les
        trois espaces du prototype.
      </p>
      <p className="deck-sign">Amine Boutahar et Yassine Mahmoudi</p>
      <div className="deck-actions">
        <button type="button" className="deck-btn deck-btn-red" onClick={onNext}>
          Découvrir AvantMoi
        </button>
        <button type="button" className="deck-btn deck-btn-blue" onClick={onSkip}>
          Tester directement
        </button>
      </div>
    </div>
  )
}

function WaitSlide() {
  return (
    <div className="deck-copy">
      <h1>Prendre sa place avant d’arriver</h1>
      <p>
        Vous souhaitez aller chez le coiffeur. Avant de vous déplacer, vous
        pouvez comparer le temps d’attente pour votre coiffeur habituel et
        pour le premier disponible. Vous choisissez votre prestation, prenez
        votre place et suivez votre tour.
      </p>
      <figure className="deck-figure deck-figure-wide">
        <img
          src="/demo/attente.png"
          alt="Deux attentes côte à côte : Mehdi, 55 à 70 minutes, et le premier libre, 5 à 10 minutes."
        />
      </figure>
    </div>
  )
}

function QueueSlide() {
  return (
    <div className="deck-copy deck-copy-wide">
      <h1>Suivre une même file d’attente</h1>
      <p>
        Chez Barbershop Atlas, le gérant peut ajouter un client arrivé sans
        rendez-vous à la même file que les clients inscrits depuis
        l’application. Le coiffeur prévient le prochain client, l’appelle,
        puis indique le début et la fin de la coupe.
      </p>
      <div className="deck-shots">
        {SHOTS.map((shot) => (
          <figure key={shot.label} className="deck-shot">
            <img
              src={shot.src}
              alt={shot.alt}
              className={shot.position === 'bottom' ? 'is-bottom' : undefined}
            />
            <figcaption>{shot.label}</figcaption>
          </figure>
        ))}
      </div>
      <p className="deck-caption">
        Le ticket d’Inès est le même dans les trois espaces : sa place, la
        file du coiffeur, puis la file du gérant.
      </p>
    </div>
  )
}

function TestSlide({
  onVisit,
  onMenu,
}: {
  onVisit: () => void
  onMenu: () => void
}) {
  return (
    <div className="deck-copy">
      <h1>À vous de tester</h1>
      <p>
        Madame Slimani, nous vous proposons de suivre une même visite dans
        les trois espaces. Vous pouvez aussi choisir une interface et
        l’explorer librement.
      </p>
      <div className="deck-actions">
        <button type="button" className="deck-btn deck-btn-red" onClick={onVisit}>
          Suivre une visite guidée
        </button>
        <button type="button" className="deck-btn deck-btn-blue" onClick={onMenu}>
          Choisir un espace à tester
        </button>
      </div>
    </div>
  )
}
