import { listFloors } from '../../logic/shops'
import { useApp } from '../../store/AppStore'
import type { BarberProfile } from '../../types'
import { DemoQueueNote } from '../demo/DemoChrome'
import { ClientSteps } from './ClientSteps'
import { ShopBar } from './ShopBar'
import { useShopFloor } from './useShopFloor'

function describeSalon(barbers: BarberProfile[], waiting: number) {
  const free = barbers
    .filter((b) => b.workStatus === 'available')
    .map((b) => b.name)

  let line = 'Aucun coiffeur n’est libre pour le moment.'
  if (free.length === 1) line = `${free[0]} est libre maintenant.`
  if (free.length > 1) {
    line = `${free.slice(0, -1).join(', ')} et ${free[free.length - 1]} sont libres.`
  }

  if (waiting === 0) return `${line} Personne n’attend.`
  if (waiting === 1) return `${line} 1 personne attend.`
  return `${line} ${waiting} personnes attendent.`
}

export function ClientHome() {
  const { state, session, selectService, setClientStep, focusMyTicket } =
    useApp()
  const floor = useShopFloor()

  if (!floor) return null

  const activeBarbers = floor.barbers.filter((b) => b.active)
  const waitingCount = floor.tickets.filter(
    (t) => t.status === 'waiting' || t.status === 'called',
  ).length
  const pastCount = listFloors(state)
    .flatMap((shop) => shop.tickets)
    .filter(
      (t) =>
        session &&
        (t.clientAccountId === session.id || t.phone === session.phone) &&
        t.status === 'completed',
    ).length
  const openHere = floor.tickets.some(
    (t) =>
      session &&
      t.clientAccountId === session.id &&
      (t.status === 'waiting' ||
        t.status === 'called' ||
        t.status === 'in_service'),
  )

  return (
    <>
      <ShopBar />
      <ClientSteps current={1} />
      <DemoQueueNote />
      <h1>Quelle coupe ?</h1>
      <p className="lead">
        Choisissez votre coupe. Ensuite vous voyez l’attente, chez votre
        coiffeur ou au premier fauteuil libre.
      </p>
      <p className="salon-now">{describeSalon(activeBarbers, waitingCount)}</p>

      {openHere && (
        <button type="button" className="btn" onClick={focusMyTicket}>
          Voir ma place dans ce salon
        </button>
      )}

      <div className="card-grid cols-3">
        {floor.services
          .filter((service) => service.active)
          .map((service) => (
            <button
              key={service.id}
              type="button"
              className="service-option service-pick"
              onClick={() => selectService(service.id)}
              disabled={activeBarbers.length === 0 || openHere}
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

      <button
        type="button"
        className="btn-ghost back-btn"
        onClick={() => setClientStep('history')}
      >
        Mes coupes passées{pastCount > 0 ? ` (${pastCount})` : ''}
      </button>
    </>
  )
}
