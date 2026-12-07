import { useNavigate } from 'react-router-dom'
import { useApp } from '../../store/AppStore'
import type { UserRole } from '../../types'
import { DEMO_HUB, DEMO_ROLE_LABEL, DEMO_ROLE_PATH } from './demoPaths'

const ROLES: UserRole[] = ['client', 'barber', 'admin']

export function DemoChrome({ active }: { active: UserRole }) {
  const navigate = useNavigate()
  const { resetDemo } = useApp()

  function reset() {
    const ok = window.confirm(
      'Réinitialiser la démo ? La file d’Atlas revient au départ, et le ticket de cette visite est effacé.',
    )
    if (ok) resetDemo()
  }

  return (
    <div className="demo-bar">
      <div className="demo-bar-row">
        <p className="demo-bar-kicker">Mode démonstration</p>
        <div className="demo-switch" role="group" aria-label="Changer de rôle">
          {ROLES.map((role) => (
            <button
              key={role}
              type="button"
              aria-current={role === active ? 'page' : undefined}
              onClick={() => navigate(DEMO_ROLE_PATH[role])}
            >
              {DEMO_ROLE_LABEL[role]}
            </button>
          ))}
        </div>
        <div className="demo-bar-actions">
          <button type="button" onClick={() => navigate(DEMO_HUB)}>
            Retour à la démo
          </button>
          <button type="button" onClick={reset}>
            Réinitialiser la démo
          </button>
        </div>
      </div>
      <p className="demo-bar-note">
        File de démonstration. Les trois rôles partagent ces données dans ce
        navigateur. Rien n’est envoyé aux comptes réels, à la file publique ni
        à Google Sheet.
      </p>
    </div>
  )
}

export function DemoQueueNote() {
  const { demoMode } = useApp()
  if (!demoMode) return null
  return (
    <p className="demo-queue-note">
      File de démonstration — visible par le client, le coiffeur et le gérant
      dans ce navigateur seulement.
    </p>
  )
}
