import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { DEMO_ROLE_PATH, type DemoRoleId } from './demoPaths'

const ROLES: {
  role: DemoRoleId
  title: string
  text: string
  action: string
}[] = [
  {
    role: 'client',
    title: 'Le client',
    text: 'Il choisit un salon et un service, voit l’attente, prend une place, puis valide son arrivée à la borne avec son code.',
    action: 'Voir l’espace client',
  },
  {
    role: 'kiosk',
    title: 'La borne d’accueil',
    text: 'Une tablette à l’entrée du salon. Le client sans réservation prend un ticket ; celui qui a réservé valide son arrivée.',
    action: 'Voir la borne',
  },
  {
    role: 'barber',
    title: 'Le coiffeur',
    text: 'Il voit les clients qu’il peut servir, appelle le suivant arrivé au salon, puis démarre et termine le service.',
    action: 'Voir l’espace coiffeur',
  },
  {
    role: 'admin',
    title: 'Le gérant',
    text: 'Il suit la file, gère le personnel, les services, les horaires et la borne de son salon.',
    action: 'Voir l’espace gérant',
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
            déplacer : barbershops, coiffure femme et salons mixtes. Le client
            suit son tour. Le salon travaille la même file.
          </p>
          <p>
            Dans chaque salon, une seule file réunit les places prises dans
            l’application et les clients arrivés à la borne. On n’appelle que
            les clients présents, sans perdre leur rang. La démonstration
            montre Barbershop Atlas et le Salon Lina, avec des données
            fictives.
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
