import { useState } from 'react'
import { BackArrow } from '../../components/BackArrow'
import { CutFeedbackForm } from '../../components/CutFeedbackForm'
import { FEEDBACK_LABEL } from '../../logic/feedback'
import { listFloors } from '../../logic/shops'
import { useApp } from '../../store/AppStore'
import { ShopBar } from './ShopBar'

function formatDate(ts: number) {
  return new Intl.DateTimeFormat('fr-MA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(ts)
}

export function ClientHistory() {
  const { state, session, setClientStep, focusMyTicket } = useApp()
  const [openFeedbackId, setOpenFeedbackId] = useState<string | null>(null)
  const hasOpen = state.tickets.some(
    (t) =>
      session &&
      t.clientAccountId === session.id &&
      (t.status === 'waiting' ||
        t.status === 'called' ||
        t.status === 'in_service'),
  )

  const history = listFloors(state)
    .flatMap((shop) =>
      shop.tickets.map((ticket) => ({ ticket, shopName: shop.name })),
    )
    .filter(
      ({ ticket }) =>
        session &&
        (ticket.clientAccountId === session.id ||
          ticket.phone === session.phone) &&
        (ticket.status === 'completed' ||
          ticket.status === 'cancelled' ||
          ticket.status === 'absent'),
    )
    .sort(
      (a, b) =>
        (b.ticket.completedAt ?? b.ticket.createdAt) -
        (a.ticket.completedAt ?? a.ticket.createdAt),
    )

  return (
    <>
      <BackArrow
        onClick={() => (hasOpen ? focusMyTicket() : setClientStep('discover'))}
        label={hasOpen ? 'Retour à ma place' : 'Retour au menu'}
      />
      {!hasOpen && <ShopBar />}
      <h1>Vos coupes passées</h1>
      <p className="lead">
        Chaque passage terminé reste lié à votre numéro, quel que soit le
        salon.
      </p>

      {history.length === 0 && (
        <div className="panel">
          Aucune coupe pour le moment. Après votre premier passage, il
          apparaîtra ici.
        </div>
      )}

      <div className="card-grid auto">
        {history.map(({ ticket, shopName }) => {
          const floor = listFloors(state).find((shop) =>
            shop.tickets.some((item) => item.id === ticket.id),
          )
          const service =
            floor?.services.find((s) => s.id === ticket.serviceId)?.name ??
            'Service'
          const barber =
            floor?.barbers.find((b) => b.id === ticket.assignedBarberId) ??
            floor?.barbers.find((b) => b.id === ticket.preferredBarberId)
          const when = ticket.completedAt ?? ticket.createdAt
          const statusLabel =
            ticket.status === 'completed'
              ? 'Terminé'
              : ticket.status === 'cancelled'
                ? 'Annulé'
                : 'Absent'
          const existing = state.feedbacks.find((f) => f.ticketId === ticket.id)
          const canReview =
            ticket.status === 'completed' && !existing

          return (
            <article key={ticket.id} className="history-card">
              <header className="row-between">
                <strong>{service}</strong>
                <span
                  className={`status-pill ${
                    ticket.status === 'completed' ? 'ok' : 'neutral'
                  }`}
                >
                  {statusLabel}
                </span>
              </header>
              <div className="sub">
                {shopName}
                {barber ? ` · avec ${barber.name}` : ''}
              </div>
              <div className="sub">{formatDate(when)}</div>
              {existing && (
                <span className="tiny muted">
                  Avis envoyé · {FEEDBACK_LABEL[existing.kind]}
                </span>
              )}
              {canReview && openFeedbackId !== ticket.id && (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setOpenFeedbackId(ticket.id)}
                >
                  Donner un avis / réclamation
                </button>
              )}
              {canReview && openFeedbackId === ticket.id && (
                <CutFeedbackForm
                  ticketId={ticket.id}
                  barberName={barber?.name ?? null}
                  onDone={() => setOpenFeedbackId(null)}
                />
              )}
            </article>
          )
        })}
      </div>
    </>
  )
}
