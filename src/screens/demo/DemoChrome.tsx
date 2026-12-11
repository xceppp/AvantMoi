import { useNavigate } from 'react-router-dom'
import { useStoredValue } from '../../platform/client/PlatformProvider'
import { ATLAS_ID, LINA_ID } from '../../platform/seed'
import { audienceBase } from '../client/audience'
import { useApp } from '../../store/AppStore'
import {
  DEMO_HUB,
  DEMO_ROLE_LABEL,
  DEMO_ROLE_PATH,
  DEMO_SALONS,
  demoKioskPath,
  type DemoRoleId,
} from './demoPaths'

const ROLES: DemoRoleId[] = ['client', 'admin', 'barber', 'kiosk']

export function useDemoSalon() {
  const [salonId, setSalonId] = useStoredValue<string>('salon')
  return [salonId ?? ATLAS_ID, setSalonId] as const
}

/** Efface toute la démonstration de ce navigateur, puis recharge. */
export function resetWholeDemo() {
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i)
    if (key?.startsWith('avantmoi-demo-')) keys.push(key)
  }
  keys.forEach((key) => localStorage.removeItem(key))
  window.location.reload()
}

export function DemoChrome({ active }: { active: DemoRoleId }) {
  const navigate = useNavigate()
  const [salonId, setSalonId] = useDemoSalon()

  function reset() {
    const ok = window.confirm(
      'Réinitialiser la démo ? Les files d’Atlas et du Salon Lina reviennent au départ.',
    )
    if (ok) resetWholeDemo()
  }

  function go(role: DemoRoleId) {
    navigate(role === 'kiosk' ? demoKioskPath(salonId) : DEMO_ROLE_PATH[role])
  }

  function pickSalon(id: string) {
    setSalonId(id)
    if (active === 'kiosk') navigate(demoKioskPath(id))
    if (active === 'client') navigate(audienceBase(id === LINA_ID ? 'women' : 'men', true))
  }

  return (
    <div className="demo-chrome">
      <div className="demo-bar">
        <div className="demo-bar-row">
          <p className="demo-bar-kicker">Mode démonstration</p>
          <div className="demo-bar-actions">
            <button type="button" onClick={() => navigate(DEMO_HUB)}>
              Retour à l’accueil
            </button>
            <button type="button" onClick={reset}>
              Réinitialiser
            </button>
          </div>
        </div>
        <div className="demo-switch" role="group" aria-label="Changer d’espace">
          {ROLES.map((role) => (
            <button
              key={role}
              type="button"
              aria-current={role === active ? 'page' : undefined}
              onClick={() => go(role)}
            >
              {DEMO_ROLE_LABEL[role]}
            </button>
          ))}
        </div>
        <div className="demo-switch demo-salons" role="group" aria-label="Salon">
          {DEMO_SALONS.map((salon) => (
            <button
              key={salon.id}
              type="button"
              aria-current={salon.id === salonId ? 'true' : undefined}
              onClick={() => pickSalon(salon.id)}
            >
              {active === 'client'
                ? salon.id === LINA_ID
                  ? 'Femmes · Salon Lina'
                  : 'Hommes · Atlas'
                : salon.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export function DemoQueueNote() {
  const { demoMode } = useApp()
  if (!demoMode) return null
  return (
    <p className="demo-queue-note">
      File de démonstration — la même pour le client, l’équipe, le gérant et la
      borne, dans ce navigateur seulement.
    </p>
  )
}
