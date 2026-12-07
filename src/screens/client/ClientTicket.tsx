import { WaitTimer } from '../../components/WaitTimer'
import {
  estimateWait,
  formatUpdatedAt,
  formatWait,
  peopleAheadForTicket,
} from '../../logic/queue'
import { findTicket, resolveFloor } from '../../logic/shops'
import { useApp } from '../../store/AppStore'
import { DemoQueueNote } from '../demo/DemoChrome'
import { ClientSteps } from './ClientSteps'
import { ShopBar } from './ShopBar'

export function ClientTicket() {
  const { state, cancelMyTicket, setClientStep } = useApp()
  const ticket = findTicket(state, state.myTicketId)
  const floor = resolveFloor(state, ticket?.shopId ?? state.selectedShopId)

  if (!ticket || !floor) {
    return (
      <>
        <h1>Pas de place en cours</h1>
        <p className="lead">Vous n’avez pas de ticket actif.</p>
        <button
          type="button"
          className="btn"
          onClick={() => setClientStep('discover')}
        >
          Voir les salons
        </button>
      </>
    )
  }

  const service =
    floor.services.find((s) => s.id === ticket.serviceId)?.name ?? 'Service'
  const estimate = estimateWait(
    floor,
    ticket.preference,
    ticket.serviceId,
    ticket.preferredBarberId,
    ticket.id,
  )
  const ahead = peopleAheadForTicket(floor.tickets, ticket, floor.barbers)
  const asked =
    floor.barbers.find((b) => b.id === ticket.preferredBarberId)?.name ?? null
  const assigned = floor.barbers.find((b) => b.id === ticket.assignedBarberId)
  const withWhom =
    ticket.preference === 'first_available'
      ? 'Le premier coiffeur libre'
      : (asked ?? 'Votre coiffeur')
  const accountAlert = ticket.clientAccountId
    ? state.notificationsByAccountId[ticket.clientAccountId]
    : null
  const comingSoon =
    Boolean(ticket.comingSoonNotifiedAt) || Boolean(accountAlert)

  const anchorAt = ticket.estimateAnchorAt ?? state.lastEstimateUpdatedAt
  const maxMinutes =
    ticket.estimateMaxMinutes ??
    (estimate.canComeNow ? 0 : estimate.maxMinutes)

  let title = 'Votre place est gardée'
  let instruction =
    'Restez dans le quartier. Cette page se met à jour quand votre tour approche.'

  if (ticket.status === 'called') {
    title = 'C’est votre tour'
    instruction = assigned
      ? `Présentez-vous au salon. ${assigned.name} vous attend.`
      : 'Présentez-vous au salon maintenant.'
  } else if (ticket.status === 'in_service') {
    title = 'La coupe a commencé'
    instruction = assigned
      ? `Vous êtes avec ${assigned.name}.`
      : 'Votre coupe est en cours.'
  } else if (ticket.status === 'waiting' && estimate.canComeNow) {
    title = 'Venez maintenant'
    instruction =
      'Un coiffeur est libre. Présentez-vous au salon, votre place est gardée.'
  } else if (ticket.status === 'waiting' && comingSoon) {
    title = 'Préparez-vous'
    instruction = 'Votre tour approche. Rapprochez-vous du salon.'
  } else if (ticket.status === 'waiting') {
    title = formatWait(estimate)
  }

  const showTimer =
    ticket.status === 'waiting' && !estimate.canComeNow && maxMinutes > 0

  return (
    <>
      <ShopBar />
      <ClientSteps current={3} />
      <DemoQueueNote />
      <p className="eyebrow">{service}</p>
      <h1>{title}</h1>
      <p className="lead">{instruction}</p>

      <div className="fact-list">
        <div className="fact">
          <span>Coupe</span>
          <strong>{service}</strong>
        </div>
        <div className="fact">
          <span>Avec</span>
          <strong>{assigned?.name ?? withWhom}</strong>
        </div>
        <div className="fact">
          <span>Devant vous</span>
          <strong>
            {ticket.status === 'waiting'
              ? ahead === 0
                ? 'Personne'
                : `${ahead} personne${ahead > 1 ? 's' : ''}`
              : '—'}
          </strong>
        </div>
      </div>

      {showTimer && (
        <div className="ticket-panel">
          <WaitTimer
            estimate={estimate}
            anchorAt={anchorAt}
            maxMinutes={maxMinutes}
            active
          />
          <p className="tiny muted">
            Estimation à {formatUpdatedAt(anchorAt)}
          </p>
        </div>
      )}

      {(ticket.status === 'waiting' || ticket.status === 'called') && (
        <button type="button" className="btn-ghost back-btn" onClick={cancelMyTicket}>
          Annuler ma place
        </button>
      )}
    </>
  )
}
