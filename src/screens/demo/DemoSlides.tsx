import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import type { UserRole } from '../../types'
import { DEMO_ROLE_PATH } from './demoPaths'

const ROLES: {
  role: UserRole
  title: string
  text: string
  action: string
}[] = [
  {
    role: 'client',
    title: 'Le client',
    text: 'Il compare l’attente de son coiffeur habituel et du premier disponible, choisit sa coupe, prend une place et suit son tour.',
    action: 'Voir l’espace client',
  },
  {
    role: 'admin',
    title: 'Le gérant',
    text: 'Il consulte la file, ajoute un client arrivé sur place, et gère l’équipe et le menu.',
    action: 'Voir l’espace gérant',
  },
  {
    role: 'barber',
    title: 'Le coiffeur',
    text: 'Il prévient le prochain client, l’appelle, puis indique le début et la fin de la coupe.',
    action: 'Voir l’espace coiffeur',
  },
]

export function DemoSlides() {
  const navigate = useNavigate()

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    const previous = meta?.getAttribute('content')
    meta?.setAttribute('content', '#ffffff')
    return () => {
      if (previous) meta?.setAttribute('content', previous)
    }
  }, [])

  return (
    <div className="deck">
      <div className="deck-pole" aria-hidden="true" />
      <header className="deck-top">
        <img className="deck-logo" src="/logo-avantmoi.png" alt="AvantMoi" />
      </header>
      <div className="deck-body">
        <div className="deck-copy deck-copy-wide">
          <p className="deck-kicker">Projet de marketing mobile</p>
          <h1>Bienvenue, Madame Slimani</h1>
          <p>
            AvantMoi sert à prendre sa place chez le coiffeur avant de se
            déplacer. Le client suit son tour. Le salon travaille la même
            file.
          </p>
          <p>
            Chez Barbershop Atlas, une seule file réunit les places prises
            dans l’application et les clients arrivés sur place. Personne
            n’attend sans savoir quand ce sera son tour.
          </p>
          <p className="deck-sign">Amine Boutahar et Yassine Mahmoudi</p>

          <div className="overview-roles">
            {ROLES.map((item) => (
              <article key={item.role} className="overview-role">
                <h2>{item.title}</h2>
                <p>{item.text}</p>
                <button
                  type="button"
                  className="deck-btn deck-btn-blue"
                  onClick={() => navigate(DEMO_ROLE_PATH[item.role])}
                >
                  {item.action}
                </button>
              </article>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
