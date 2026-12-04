import { useEffect, useMemo, useState } from 'react'
import { AppShell } from '../../components/AppShell'
import { QUEUE_RULE_FR } from '../../data/seed'
import { formatPhoneDisplay } from '../../logic/phone'
import { describePreference, waitingTickets } from '../../logic/queue'
import { liveRemainingMinutes } from '../../logic/time'
import { useApp } from '../../store/AppStore'
import type { TicketPreference } from '../../types'
import { SheetsConnect } from './SheetsConnect'

export function AdminApp() {
  const {
    state,
    createBarberAccount,
    setBarberActive,
    addWalkIn,
    markAbsentOrSkip,
    toggleRuleInfo,
    clearQueue,
  } = useApp()

  const [barberName, setBarberName] = useState('')
  const [barberPhone, setBarberPhone] = useState('')
  const [createError, setCreateError] = useState<string | null>(null)
  const [createOk, setCreateOk] = useState<string | null>(null)

  const [walkInName, setWalkInName] = useState('')
  const [walkInPref, setWalkInPref] =
    useState<TicketPreference>('first_available')
  const [walkInBarber, setWalkInBarber] = useState(
    state.barbers.find((b) => b.active)?.id ?? '',
  )
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const queue = useMemo(
    () =>
      waitingTickets(state.tickets).filter(
        (t) => t.status === 'waiting' || t.status === 'called',
      ),
    [state.tickets],
  )

  function onCreateBarber(e: React.FormEvent) {
    e.preventDefault()
    setCreateOk(null)
    const result = createBarberAccount({
      name: barberName,
      phone: barberPhone,
    })
    if (!result.ok) {
      setCreateError(result.error)
      return
    }
    setCreateError(null)
    setCreateOk(
      `Compte créé. Connexion coiffeur : ${formatPhoneDisplay(barberPhone)}.`,
    )
    setBarberName('')
    setBarberPhone('')
  }

  return (
    <AppShell title="Admin salon" subtitle="Gérant">
      <div className="pole-accent" aria-hidden />
      <p className="eyebrow">{state.salon.city}</p>
      <h1>{state.salon.name}</h1>
      <p className="lead">
        Gérez l’équipe, la file, les walk-ins et le registre Google Sheet.
      </p>

      <SheetsConnect />

      <section className="stack">
        <div className="row-between">
          <h2>Équipe</h2>
          <button type="button" className="btn-ghost" onClick={toggleRuleInfo}>
            {state.showRuleInfo ? 'Masquer' : 'Règle de file'}
          </button>
        </div>
        {state.showRuleInfo && <div className="rule-box">{QUEUE_RULE_FR}</div>}

        {state.barbers.map((barber) => (
          <article key={barber.id} className="barber-row">
            <header>
              <div>
                <h3>{barber.name}</h3>
                <div className="tiny muted">
                  {formatPhoneDisplay(barber.phone)}
                  {' · '}
                  {barber.workStatus === 'serving'
                    ? `En service · ~${liveRemainingMinutes(barber, now)} min`
                    : barber.workStatus === 'available'
                      ? 'Disponible'
                      : 'Hors service'}
                </div>
              </div>
              <span
                className={`status-pill ${barber.active ? 'ok' : 'neutral'}`}
              >
                {barber.active ? 'Actif' : 'Inactif'}
              </span>
            </header>
            <div className="barber-actions">
              <button
                type="button"
                className={barber.active ? 'btn-danger' : 'btn-secondary'}
                onClick={() => setBarberActive(barber.id, !barber.active)}
              >
                {barber.active ? 'Désactiver' : 'Réactiver'}
              </button>
            </div>
          </article>
        ))}
      </section>

      <section className="stack">
        <h2>Créer un coiffeur</h2>
        <form className="panel stack" onSubmit={onCreateBarber}>
          <label className="form-row">
            <span className="tiny muted">Nom</span>
            <input
              value={barberName}
              onChange={(e) => setBarberName(e.target.value)}
              placeholder="Nom du coiffeur"
              required
            />
          </label>
          <label className="form-row">
            <span className="tiny muted">Numéro de connexion</span>
            <input
              inputMode="tel"
              value={barberPhone}
              onChange={(e) => setBarberPhone(e.target.value)}
              placeholder="06 XX XX XX XX"
              required
            />
          </label>
          {createError && <p className="form-error">{createError}</p>}
          {createOk && <p className="form-ok">{createOk}</p>}
          <button type="submit" className="btn">
            Créer le compte coiffeur
          </button>
        </form>
      </section>

      <section className="stack">
        <h2>Ajouter un walk-in</h2>
        <div className="panel stack">
          <label className="form-row">
            <span className="tiny muted">Nom du client</span>
            <input
              value={walkInName}
              onChange={(e) => setWalkInName(e.target.value)}
              placeholder="Prénom"
            />
          </label>
          <label className="form-row">
            <span className="tiny muted">Préférence</span>
            <select
              value={walkInPref}
              onChange={(e) =>
                setWalkInPref(e.target.value as TicketPreference)
              }
            >
              <option value="first_available">Premier disponible</option>
              <option value="usual">Coiffeur précis</option>
            </select>
          </label>
          {walkInPref === 'usual' && (
            <label className="form-row">
              <span className="tiny muted">Coiffeur</span>
              <select
                value={walkInBarber}
                onChange={(e) => setWalkInBarber(e.target.value)}
              >
                {state.barbers
                  .filter((b) => b.active)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <button
            type="button"
            className="btn-secondary"
            disabled={!walkInName.trim()}
            onClick={() => {
              addWalkIn(walkInName, walkInPref, walkInBarber)
              setWalkInName('')
            }}
          >
            Ajouter à la file
          </button>
        </div>
      </section>

      <section className="stack">
        <h2>File d’attente</h2>
        {queue.length === 0 && (
          <div className="panel tiny muted">Aucun ticket en attente.</div>
        )}
        {queue.map((ticket, index) => {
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
                    {ticket.phone
                      ? ` · ${formatPhoneDisplay(ticket.phone)}`
                      : ''}
                    {' · '}
                    {ticket.status === 'called' ? 'Appelé' : 'En attente'}
                  </div>
                </div>
                {ticket.status === 'waiting' && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => markAbsentOrSkip(ticket.id)}
                  >
                    Retirer
                  </button>
                )}
              </header>
            </article>
          )
        })}
      </section>

      <div className="footer-actions">
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            if (
              window.confirm(
                'Vider toute la file et libérer les coiffeurs ?',
              )
            ) {
              clearQueue()
            }
          }}
        >
          Vider la file
        </button>
      </div>
    </AppShell>
  )
}
