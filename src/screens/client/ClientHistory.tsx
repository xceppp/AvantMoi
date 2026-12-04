import { describePreference } from '../../logic/queue'
import { useApp } from '../../store/AppStore'

function formatDate(ts: number) {
  return new Intl.DateTimeFormat('fr-MA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(ts)
}

export function ClientHistory() {
  const { state, session, setClientStep } = useApp()

  const history = state.tickets
    .filter(
      (t) =>
        session &&
        (t.clientAccountId === session.id || t.phone === session.phone) &&
        (t.status === 'completed' ||
          t.status === 'cancelled' ||
          t.status === 'absent'),
    )
    .sort(
      (a, b) =>
        (b.completedAt ?? b.createdAt) - (a.completedAt ?? a.createdAt),
    )

  return (
    <>
      <button
        type="button"
        className="btn-ghost back-btn"
        onClick={() => setClientStep('home')}
      >
        ← Accueil
      </button>
      <p className="eyebrow">Mon historique</p>
      <h1>Mes coupes</h1>
      <p className="lead">
        Vos passages passés chez {state.salon.name}, liés à votre numéro.
      </p>

      {history.length === 0 && (
        <div className="panel tiny muted">
          Aucune coupe enregistrée pour le moment. Après un service terminé,
          elle apparaîtra ici.
        </div>
      )}

      <div className="stack">
        {history.map((ticket) => {
          const service =
            state.services.find((s) => s.id === ticket.serviceId)?.name ??
            'Service'
          const barber =
            state.barbers.find((b) => b.id === ticket.assignedBarberId) ??
            state.barbers.find((b) => b.id === ticket.preferredBarberId)
          const when = ticket.completedAt ?? ticket.createdAt
          const statusLabel =
            ticket.status === 'completed'
              ? 'Terminé'
              : ticket.status === 'cancelled'
                ? 'Annulé'
                : 'Absent'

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
                {barber ? barber.name : describePreference(ticket, state.barbers)}
              </div>
              <div className="sub">{formatDate(when)}</div>
            </article>
          )
        })}
      </div>
    </>
  )
}
