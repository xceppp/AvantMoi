import { BackArrow } from '../../components/BackArrow'
import { useApp } from '../../store/AppStore'
import { ShopBar } from './ShopBar'
import { useShopFloor } from './useShopFloor'

export function ClientService() {
  const { selectService, setClientStep } = useApp()
  const floor = useShopFloor()
  if (!floor) return null

  return (
    <>
      <ShopBar />
      <BackArrow onClick={() => setClientStep('home')} label="Retour" />
      <p className="eyebrow">Étape 1</p>
      <h1>Pour quelle coupe venez-vous ?</h1>
      <p className="lead">
        Touchez une coupe pour voir l’attente avant de vous déplacer.
      </p>

      <div className="card-grid cols-3">
        {floor.services
          .filter((service) => service.active)
          .map((service) => (
            <button
              key={service.id}
              type="button"
              className="service-option"
              onClick={() => selectService(service.id)}
            >
              <span>
                <strong>{service.name}</strong>
                <span className="tiny muted">
                  {service.priceMad} MAD · ~{service.durationMinutes} min
                </span>
              </span>
              <span className="pick-go">Voir l’attente</span>
            </button>
          ))}
      </div>
    </>
  )
}
