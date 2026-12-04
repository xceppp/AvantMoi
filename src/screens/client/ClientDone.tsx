import { useApp } from '../../store/AppStore'

export function ClientDone() {
  const { state, setClientStep } = useApp()
  const ticket = state.tickets.find((t) => t.id === state.myTicketId)

  const title =
    ticket?.status === 'cancelled'
      ? 'Ticket annulé'
      : ticket?.status === 'absent'
        ? 'Passage manqué'
        : 'Service terminé'

  const message =
    ticket?.status === 'cancelled'
      ? 'Votre place a été libérée.'
      : ticket?.status === 'absent'
        ? 'Le salon a signalé une absence. La file continue.'
        : 'Merci — votre passage est clôturé.'

  return (
    <>
      <div className="done-hero">
        <span className="status-pill ok" style={{ margin: '0 auto' }}>
          {title}
        </span>
        <h1>{title}</h1>
        <p className="lead">{message}</p>
      </div>
      <div className="footer-actions">
        <button
          type="button"
          className="btn"
          onClick={() => setClientStep('home')}
        >
          Retour à l’accueil
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setClientStep('history')}
        >
          Voir mon historique
        </button>
      </div>
    </>
  )
}
