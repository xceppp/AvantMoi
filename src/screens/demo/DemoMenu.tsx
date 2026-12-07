import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../store/AppStore'
import type { UserRole } from '../../types'
import { DEMO_HUB, DEMO_ROLE_PATH } from './demoPaths'
import { writeGuide, writeSlide } from './demoGuide'

const CARDS: { role: UserRole; title: string; text: string }[] = [
  {
    role: 'client',
    title: 'Espace client',
    text: 'Comparez l’attente, prenez une place et suivez votre tour.',
  },
  {
    role: 'barber',
    title: 'Espace coiffeur',
    text: 'Prévenez le client, appelez-le puis terminez la coupe.',
  },
  {
    role: 'admin',
    title: 'Espace gérant',
    text: 'Consultez la file, ajoutez un client sur place et gérez l’équipe.',
  },
]

export function DemoMenu() {
  const navigate = useNavigate()
  const { resetDemo } = useApp()

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    const previous = meta?.getAttribute('content')
    meta?.setAttribute('content', '#ffffff')
    return () => {
      if (previous) meta?.setAttribute('content', previous)
    }
  }, [])

  function openRole(role: UserRole) {
    writeGuide(null)
    navigate(DEMO_ROLE_PATH[role])
  }

  function startVisit() {
    resetDemo()
    writeGuide(0)
    writeSlide(3)
    navigate(DEMO_ROLE_PATH.client)
  }

  function reset() {
    const ok = window.confirm(
      'Réinitialiser la démo ? La file d’Atlas revient au départ, et le ticket de cette visite est effacé.',
    )
    if (ok) resetDemo()
  }

  return (
    <div className="deck">
      <div className="deck-pole" aria-hidden="true" />
      <header className="deck-top">
        <img className="deck-logo" src="/logo-avantmoi.png" alt="AvantMoi" />
        <button
          type="button"
          className="deck-skip"
          onClick={() => navigate(DEMO_HUB)}
        >
          Retour à la présentation
        </button>
      </header>
      <div className="deck-body">
        <div className="deck-copy deck-copy-wide">
          <p className="deck-kicker">Barbershop Atlas · Meknès</p>
          <h1>Choisir un espace</h1>
          <p>
            Trois comptes fictifs, une seule file. Aucun numéro ni GPS n’est
            demandé. Ce que vous faites ici reste dans ce navigateur.
          </p>
          <div className="deck-cards">
            {CARDS.map((card) => (
              <button
                key={card.role}
                type="button"
                className="deck-card"
                onClick={() => openRole(card.role)}
              >
                <strong>{card.title}</strong>
                <span>{card.text}</span>
              </button>
            ))}
          </div>
          <div className="deck-menu-links">
            <button type="button" className="deck-text" onClick={startVisit}>
              Suivre une visite guidée
            </button>
            <button type="button" className="deck-text" onClick={reset}>
              Réinitialiser la démo
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
