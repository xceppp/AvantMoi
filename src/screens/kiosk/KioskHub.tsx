import { Link } from 'react-router-dom'
import { CATEGORY_SINGLE } from '../../platform/client/labels'
import { usePlatformQuery } from '../../platform/client/PlatformProvider'
import { useTestAccess } from '../../platform/client/testAccess'
import type { PublicSalon } from '../../platform/types'

/** /borne : choisir le salon dont cette tablette sera la borne. */
export function KioskHub() {
  const { data, error } = usePlatformQuery<PublicSalon[]>('salons.list', {}, { intervalMs: 15_000 })
  const test = useTestAccess(15_000)

  return (
    <div className="kiosk-root">
      <div className="kiosk">
        <header className="kiosk-top">
          <strong>AvantMoi</strong>
          <span>Borne d’accueil</span>
        </header>
        <main className="kiosk-main">
          <div className="kiosk-flow">
            <h1>Quel salon ?</h1>
            <p className="kiosk-hint">
              {test
                ? 'Accès test : la clé de chaque borne est déjà remplie.'
                : 'Choisissez le salon, puis entrez la clé donnée par le gérant.'}
            </p>
            {error && !data && <p className="kiosk-error">{error.message}</p>}
            <div className="kiosk-grid">
              {(data ?? []).map((salon) => (
                <Link
                  key={salon.id}
                  to={`/borne/${salon.id}`}
                  className={`kiosk-option kiosk-hub-${salon.category}`}
                >
                  <strong>{salon.name}</strong>
                  <span>
                    {CATEGORY_SINGLE[salon.category]} · {salon.area}, {salon.city}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
