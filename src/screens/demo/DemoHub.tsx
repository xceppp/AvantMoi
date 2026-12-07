import { useNavigate } from 'react-router-dom'
import { PortalFrame } from '../../components/PortalFrame'
import { useApp } from '../../store/AppStore'
import { DEMO_ROLE_PATH } from './demoPaths'

const STEPS = [
  'Client — Choisir une prestation et prendre une place chez Atlas. Comparez Mehdi (« mon coiffeur », file plus longue) et « Le premier libre ». Prenez le plus rapide pour enchaîner tout de suite.',
  'Gérant — Retrouver le ticket d’Inès Bennani, puis ajouter un client sans rendez-vous. Un walk-in « premier disponible » se place derrière elle. Un walk-in demandé pour Mehdi reste dans la file de Mehdi.',
  'Coiffeur — Prévenir le client, terminer la coupe déjà en cours (le minuteur n’est pas bloquant), l’appeler, commencer puis terminer la coupe. Youssef est le coiffeur de ce parcours.',
  'Client — Voir la coupe terminée, ouvrir le profil (onglet Coupes) et laisser un avis sur l’écran de fin.',
]

const EXPLORE = [
  'Carte, recherche et GPS : Disponibilité. Atlas s’ouvre sans localisation. Refuser le GPS n’empêche pas la visite.',
  'Favoris : l’étoile sur la fiche d’un salon.',
  'Annulation : « Annuler ma place » sur le ticket en cours.',
  'Points et extras : le point du profil, onglet Extras. Inès a déjà 10 points.',
  'Avis et réclamations : après la coupe, puis l’onglet Avis du gérant.',
  'Menu et prix : espace gérant, onglet Menu.',
  'Disponibilité et équipe : Pause chez le coiffeur, onglet Équipe chez le gérant.',
]

export function DemoHub() {
  const navigate = useNavigate()
  const { resetDemo } = useApp()

  function reset() {
    const ok = window.confirm(
      'Réinitialiser la démo ? La file d’Atlas revient au départ.',
    )
    if (ok) resetDemo()
  }

  return (
    <PortalFrame role="client">
      <div className="app-screen">
        <header className="app-topbar">
          <span className="topbar-spacer" />
          <img
            className="topbar-logo"
            src="/logo-avantmoi.png"
            alt="AvantMoi"
          />
          <span className="topbar-spacer" />
        </header>
        <div className="app-content demo-hub">
          <p className="eyebrow">Mode démonstration · Meknès</p>
          <h1>Démonstration AvantMoi</h1>
          <p className="lead">
            Barbershop Atlas, trois comptes fictifs, une seule file. Un clic
            ouvre chaque rôle, sans numéro. Les actions restent dans ce
            navigateur : elles ne touchent pas les comptes réels, la file
            publique, ni Google Sheet.
          </p>

          <nav className="home-menu demo-role-nav" aria-label="Espaces de démonstration">
            <button
              type="button"
              className="home-menu-btn"
              onClick={() => navigate(DEMO_ROLE_PATH.client)}
            >
              <span className="home-menu-kicker">Inès Bennani</span>
              <strong>Tester l’espace client</strong>
              <span className="tiny muted">
                Choisir une coupe et prendre une place
              </span>
            </button>
            <button
              type="button"
              className="home-menu-btn"
              onClick={() => navigate(DEMO_ROLE_PATH.barber)}
            >
              <span className="home-menu-kicker">Youssef Alaoui</span>
              <strong>Tester l’espace coiffeur</strong>
              <span className="tiny muted">
                Prévenir, appeler, commencer, terminer
              </span>
            </button>
            <button
              type="button"
              className="home-menu-btn"
              onClick={() => navigate(DEMO_ROLE_PATH.admin)}
            >
              <span className="home-menu-kicker">Salma El Fassi</span>
              <strong>Tester l’espace gérant</strong>
              <span className="tiny muted">
                Retrouver le ticket et ajouter un walk-in
              </span>
            </button>
          </nav>

          <div className="demo-hub-panels">
          <section className="demo-panel">
            <h2>Parcours suggéré</h2>
            <ol className="demo-steps">
              {STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className="tiny muted">
              Un client qui choisit un coiffeur reste dans la file de ce
              coiffeur. Un ticket « premier disponible » peut être appelé par
              n’importe quel coiffeur libre, une seule fois.
            </p>
          </section>

          <section className="demo-panel">
            <h2>Ensuite, à explorer</h2>
            <ul className="demo-steps">
              {EXPLORE.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
          </div>

          <p className="demo-queue-note">
            File de démonstration. Les trois rôles lisent et modifient les
            mêmes tickets Atlas, uniquement dans ce navigateur.
          </p>

          <button type="button" className="btn-ghost" onClick={reset}>
            Réinitialiser la démo
          </button>
        </div>
      </div>
    </PortalFrame>
  )
}
