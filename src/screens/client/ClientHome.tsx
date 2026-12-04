import { useEffect, useState } from 'react'
import { liveRemainingMinutes } from '../../logic/time'
import { useApp } from '../../store/AppStore'

export function ClientHome() {
  const { state, session, setClientStep } = useApp()
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const activeBarbers = state.barbers.filter((b) => b.active)
  const availableNow = activeBarbers.filter(
    (b) => b.workStatus === 'available',
  ).length
  const waitingCount = state.tickets.filter(
    (t) => t.status === 'waiting' || t.status === 'called',
  ).length
  const pastCount = state.tickets.filter(
    (t) =>
      session &&
      (t.clientAccountId === session.id || t.phone === session.phone) &&
      t.status === 'completed',
  ).length

  return (
    <>
      <div className="pole-accent" aria-hidden />
      <p className="eyebrow">{state.salon.city}</p>
      <h1>{state.salon.name}</h1>
      <p className="lead">
        Comparez l’attente de votre coiffeur habituel et du premier disponible
        avant de vous déplacer.
      </p>

      <div className="panel stack">
        <div className="row-between">
          <strong>Coiffeurs disponibles</strong>
          <span className={`status-pill ${availableNow > 0 ? 'ok' : 'wait'}`}>
            {availableNow}/{activeBarbers.length}
          </span>
        </div>
        <div className="row-between">
          <strong>Clients en file</strong>
          <span className="status-pill neutral">{waitingCount}</span>
        </div>
        <div className="row-between">
          <strong>Mes coupes passées</strong>
          <span className="status-pill ok">{pastCount}</span>
        </div>
        {activeBarbers.map((b) => (
          <div key={b.id} className="row-between tiny">
            <span>{b.name}</span>
            <span className="muted">
              {b.workStatus === 'serving'
                ? `En service · ${liveRemainingMinutes(b, now)} min`
                : b.workStatus === 'available'
                  ? 'Disponible'
                  : 'Pause'}
            </span>
          </div>
        ))}
      </div>

      <div className="footer-actions">
        <button
          type="button"
          className="btn"
          onClick={() => setClientStep('service')}
          disabled={activeBarbers.length === 0}
        >
          Choisir un service
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setClientStep('history')}
        >
          Mon historique de coupes
        </button>
      </div>
    </>
  )
}
