import { WaitTimer } from '../../components/WaitTimer'
import {
  describePreference,
  estimateWait,
  formatUpdatedAt,
  formatWait,
  peopleAheadForTicket,
} from '../../logic/queue'
import { useApp } from '../../store/AppStore'

export function ClientTicket() {
  const { state, cancelMyTicket } = useApp()
  const ticket = state.tickets.find((t) => t.id === state.myTicketId)

  if (!ticket) {
    return <p className="lead">Aucun ticket actif.</p>
  }

  const service =
    state.services.find((s) => s.id === ticket.serviceId)?.name ?? 'Service'
  const estimate = estimateWait(
    state,
    ticket.preference,
    ticket.serviceId,
    ticket.preferredBarberId,
    ticket.id,
  )
  const ahead = peopleAheadForTicket(state.tickets, ticket, state.barbers)
  const assigned = state.barbers.find((b) => b.id === ticket.assignedBarberId)
  const accountAlert = ticket.clientAccountId
    ? state.notificationsByAccountId[ticket.clientAccountId]
    : null
  const comingSoon =
    Boolean(ticket.comingSoonNotifiedAt) || Boolean(accountAlert)

  const anchorAt = ticket.estimateAnchorAt ?? state.lastEstimateUpdatedAt
  const maxMinutes =
    ticket.estimateMaxMinutes ??
    (estimate.canComeNow ? 0 : estimate.maxMinutes)

  let statusLabel = 'Place réservée'
  if (ticket.status === 'called') statusLabel = 'Votre tour approche'
  else if (ticket.status === 'in_service') statusLabel = 'En cours de service'
  else if (ticket.status === 'waiting' && estimate.canComeNow) {
    statusLabel = 'Vous pouvez venir maintenant'
  } else if (ticket.status === 'waiting' && comingSoon) {
    statusLabel = 'Votre tour approche — préparez-vous'
  }

  return (
    <>
      <p className="eyebrow">Votre ticket</p>
      <h1>Votre place</h1>
      <p className="lead">Votre place est réservée dans la file.</p>

      <div className="ticket-panel">
        <span className="status-pill on-dark">{statusLabel}</span>
        <div className="big">{service}</div>
        <div className="muted">{describePreference(ticket, state.barbers)}</div>

        {ticket.status === 'waiting' && (
          <>
            <WaitTimer
              estimate={estimate}
              anchorAt={anchorAt}
              maxMinutes={maxMinutes}
              active
            />
            <div className="tiny muted" style={{ marginTop: 4 }}>
              {formatWait(estimate)}
              {' · '}
              {ahead === 0
                ? 'Vous êtes le prochain éligible'
                : `${ahead} devant vous`}
              {' · '}
              Mis à jour {formatUpdatedAt(anchorAt)}
            </div>
          </>
        )}

        {comingSoon && ticket.status === 'waiting' && (
          <div className="coming-soon-box">
            Votre tour approche — préparez-vous.
          </div>
        )}

        {ticket.status === 'called' && (
          <div className="tiny muted">
            Présentez-vous au salon
            {assigned ? ` · ${assigned.name} vous attend` : ''}.
          </div>
        )}

        {ticket.status === 'in_service' && assigned && (
          <div className="tiny muted">
            Service en cours avec {assigned.name}.
          </div>
        )}
      </div>

      {(ticket.status === 'waiting' || ticket.status === 'called') && (
        <div className="footer-actions">
          <button type="button" className="btn-danger" onClick={cancelMyTicket}>
            Annuler mon ticket
          </button>
        </div>
      )}
    </>
  )
}
