import { useEffect, useState } from 'react'
import { AppShell } from '../../components/AppShell'
import { formatPhoneDisplay } from '../../logic/phone'
import {
  describePreference,
  eligibleWaitingTickets,
  nextEligibleTicket,
} from '../../logic/queue'
import { liveRemainingMinutes } from '../../logic/time'
import { DemoQueueNote } from '../demo/DemoChrome'
import { useApp } from '../../store/AppStore'

export function BarberApp() {
  const {
    state,
    session,
    callNext,
    startService,
    finishService,
    markAbsentOrSkip,
    setBarberWorkStatus,
    notifyNextClient,
    demoMode,
  } = useApp()
  const [notifyMsg, setNotifyMsg] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const barber = state.barbers.find((b) => b.id === session?.barberId)

  if (!barber) {
    return (
      <AppShell title="Coiffeur" subtitle="Espace coiffeur">
        <p className="lead">
          Aucun profil coiffeur lié à ce compte. Demandez au gérant de vous
          créer un accès.
        </p>
      </AppShell>
    )
  }

  const barberId = barber.id
  const called = state.tickets.find(
    (t) => t.status === 'called' && t.assignedBarberId === barberId,
  )
  const current = state.tickets.find((t) => t.id === barber.currentTicketId)
  const next = nextEligibleTicket(state.tickets, barberId)
  const myQueue = eligibleWaitingTickets(state.tickets, barberId).filter(
    (t) => t.status === 'waiting',
  )
  const remaining = liveRemainingMinutes(barber, now)
  const closeToFinish = barber.workStatus === 'serving' && remaining <= 10
  const alreadyNotified = Boolean(next?.comingSoonNotifiedAt)

  function onNotifyNext() {
    const result = notifyNextClient(barberId)
    if (!result.ok) {
      setNotifyMsg(result.error)
      return
    }
    setNotifyMsg(`Notification envoyée à ${result.clientLabel}.`)
  }

  return (
    <AppShell title="Coiffeur" subtitle={barber.name}>
      <div className="pole-accent" aria-hidden />
      <p className="eyebrow">{state.salon.name}</p>
      <h1>Bonjour {barber.name}</h1>
      <p className="lead">
        Gérez votre file : prévenir le prochain client, appeler, démarrer,
        terminer.
      </p>

      <div className="workspace barber-board">
      <div className="panel stack area-status">
        <div className="row-between">
          <strong>Statut</strong>
          <span
            className={`status-pill ${
              barber.workStatus === 'available'
                ? 'ok'
                : barber.workStatus === 'serving'
                  ? 'wait'
                  : 'neutral'
            }`}
          >
            {barber.workStatus === 'available'
              ? 'Disponible'
              : barber.workStatus === 'serving'
                ? 'En service'
                : 'Pause'}
          </span>
        </div>
        <div className="tiny muted">
          Connexion : {formatPhoneDisplay(barber.phone)}
        </div>
        {barber.workStatus !== 'serving' && (
          <div className="barber-actions">
            {barber.workStatus !== 'available' && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setBarberWorkStatus(barber.id, 'available')}
              >
                Me rendre disponible
              </button>
            )}
            {barber.workStatus === 'available' && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setBarberWorkStatus(barber.id, 'off')}
              >
                Pause
              </button>
            )}
          </div>
        )}
      </div>

      <section className="stack area-actions">
        <h2>Actions</h2>
        <article className="barber-row">
          <div className="tiny muted">
            {barber.workStatus === 'serving' && current
              ? `Client en cours : ${current.label} · ~${remaining} min restantes`
              : called
                ? `Appelé : ${called.label}`
                : next
                  ? `Prochain éligible : ${next.label}`
                  : 'Aucun client éligible pour le moment'}
          </div>
          <div className="barber-actions">
            {barber.workStatus === 'available' && !called && (
              <button
                type="button"
                className="btn"
                disabled={!next}
                onClick={() => callNext(barber.id)}
              >
                Appeler le suivant
              </button>
            )}
            {called && (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => startService(barber.id)}
                >
                  Démarrer le service
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  onClick={() => markAbsentOrSkip(called.id)}
                >
                  Absent / passer
                </button>
              </>
            )}
            {barber.workStatus === 'serving' && (
              <>
                <button
                  type="button"
                  className={closeToFinish ? 'btn' : 'btn-secondary'}
                  disabled={!next || alreadyNotified}
                  onClick={onNotifyNext}
                >
                  {alreadyNotified
                    ? 'Prochain déjà notifié'
                    : 'Notifier le prochain client'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => finishService(barber.id)}
                >
                  Terminer le service
                </button>
              </>
            )}
          </div>
          {barber.workStatus === 'serving' && next && (
            <p className="tiny muted" style={{ margin: 0 }}>
              {closeToFinish
                ? `≈ ${remaining} min restantes — moment idéal pour prévenir ${next.label}.`
                : `Conseil : prévenez ${next.label} vers 10 min avant la fin (~${remaining} min restantes).`}
            </p>
          )}
          {notifyMsg && <p className="form-ok">{notifyMsg}</p>}
        </article>
      </section>

      <section className="stack area-queue">
        <h2>{demoMode ? 'File de démonstration' : 'Ma file éligible'}</h2>
        <DemoQueueNote />
        {myQueue.length === 0 && (
          <div className="panel tiny muted">File vide pour vous.</div>
        )}
        {myQueue.map((ticket, index) => {
          const service =
            state.services.find((s) => s.id === ticket.serviceId)?.name ??
            'Service'
          return (
            <article key={ticket.id} className="queue-item">
              <header>
                <div>
                  <strong>
                    #{index + 1} · {ticket.label}
                  </strong>
                  <div className="sub">
                    {service} · {describePreference(ticket, state.barbers)}
                  </div>
                  <div className="sub">
                    {ticket.source === 'app' ? 'Via app' : 'Walk-in'}
                    {ticket.comingSoonNotifiedAt
                      ? ' · Notifié : tour approche'
                      : ''}
                  </div>
                </div>
              </header>
            </article>
          )
        })}
      </section>
      </div>
    </AppShell>
  )
}
