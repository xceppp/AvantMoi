import { useEffect, useState } from 'react'
import {
  SOURCE_LABEL,
  STAFF_STATUS_LABEL,
  STAFF_STATUS_TONE,
  formatClock,
} from '../../platform/client/labels'
import { newIdemKey, usePlatformQuery } from '../../platform/client/PlatformProvider'
import { useSalonTheme } from '../../platform/client/salonTheme'
import type { StaffSessionInfo } from '../../platform/client/staffSession'
import type { StaffTicket, StaffView } from '../../platform/types'
import { StaffShell } from './StaffShell'
import { useStaffActions } from './useStaffActions'
import { WalkInForm } from './WalkInForm'

function canServe(ticket: StaffTicket, me: { id: string; serviceIds: string[] }) {
  return (
    me.serviceIds.includes(ticket.serviceId) &&
    (ticket.preference === 'first' || ticket.preferredStaffId === me.id)
  )
}

export function StaffApp({
  session,
  onLogout,
  onExpired,
}: {
  session: StaffSessionInfo
  onLogout: () => void
  onExpired: () => void
}) {
  const auth = { token: session.token }
  const query = usePlatformQuery<StaffView>('staff.view', {}, { auth })
  useSalonTheme(query.data?.salon.category)
  const { run, pending, feedback } = useStaffActions(session.token, query.refresh)
  const [now, setNow] = useState(Date.now())
  const [showWalkIn, setShowWalkIn] = useState(false)

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (query.error?.code === 'auth') onExpired()
  }, [onExpired, query.error])

  const view = query.data
  if (!view) {
    return (
      <StaffShell onLogout={onLogout}>
        <p className="lead">{query.error ? query.error.message : 'Chargement de la file…'}</p>
      </StaffShell>
    )
  }

  const salon = view.salon
  const me = salon.staff.find((s) => s.id === view.me.id)
  if (!me) {
    return (
      <StaffShell onLogout={onLogout}>
        <p className="lead">Ce compte n’est plus actif dans {salon.name}.</p>
      </StaffShell>
    )
  }

  const serviceName = (id: string) => salon.services.find((s) => s.id === id)?.name ?? 'Service'
  const staffName = (id: string | null) => salon.staff.find((s) => s.id === id)?.name ?? ''
  const mine = view.tickets.filter((t) => t.assignedStaffId === me.id)
  const called = mine.find((t) => t.status === 'called') ?? null
  const serving = mine.find((t) => t.status === 'in_service') ?? null
  const eligible = view.tickets.filter((t) => t.status === 'waiting' && canServe(t, me))
  const presentCount = eligible.filter((t) => t.present).length
  const remoteCount = eligible.length - presentCount
  const others = view.tickets.filter(
    (t) => t.status === 'waiting' && !canServe(t, me),
  ).length
  const nextUp = eligible[0] ?? null
  const free = me.status === 'available' && !called && !serving
  const remaining =
    serving && me.serviceStartedAt
      ? Math.max(
          0,
          Math.ceil(
            (me.serviceStartedAt + (me.serviceDurationMinutes ?? 30) * 60_000 - now) / 60_000,
          ),
        )
      : 0

  return (
    <StaffShell onLogout={onLogout}>
      <div className="pole-accent" aria-hidden />
      <p className="eyebrow">{salon.name} · Équipe</p>
      <h1>Bonjour {me.name}</h1>
      <p className="lead">
        File partagée du salon : vous voyez les clients que vous pouvez servir. Seuls les clients
        arrivés au salon peuvent être appelés.
      </p>

      <div className="workspace barber-board">
        <div className="panel stack area-status">
          <div className="row-between">
            <strong>Statut</strong>
            <span className={`status-pill ${STAFF_STATUS_TONE[me.status]}`}>
              {STAFF_STATUS_LABEL[me.status]}
            </span>
          </div>
          <span className="tiny muted">
            Services : {me.serviceIds.map(serviceName).join(', ') || 'aucun'}
          </span>
          {me.status !== 'serving' && !called && (
            <div className="barber-actions">
              {me.status === 'off' ? (
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={Boolean(pending)}
                  onClick={() => run('staff.status', { status: 'available' })}
                >
                  Me rendre disponible
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={Boolean(pending)}
                  onClick={() => run('staff.status', { status: 'off' })}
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
            {serving ? (
              <>
                <div>
                  <strong>
                    En service : {serving.ref} · {serving.name}
                  </strong>
                  <div className="tiny muted">
                    {serviceName(serving.serviceId)} · environ {remaining} min restantes
                  </div>
                </div>
                <div className="barber-actions">
                  <button
                    type="button"
                    className="btn"
                    disabled={Boolean(pending)}
                    onClick={() => run('staff.complete', {}, `${serving.ref} terminé.`)}
                  >
                    Terminer le service
                  </button>
                  {nextUp && !nextUp.notifiedAt && (
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={Boolean(pending)}
                      onClick={() =>
                        run('staff.notify', { ticketId: nextUp.id }, `${nextUp.ref} est prévenu.`)
                      }
                    >
                      Prévenir {nextUp.ref}
                    </button>
                  )}
                </div>
              </>
            ) : called ? (
              <>
                <div>
                  <strong>
                    Appelé : {called.ref} · {called.name}
                  </strong>
                  <div className="tiny muted">{serviceName(called.serviceId)}</div>
                </div>
                <div className="barber-actions">
                  <button
                    type="button"
                    className="btn"
                    disabled={Boolean(pending)}
                    onClick={() => run('staff.start', {})}
                  >
                    Démarrer le service
                  </button>
                  <button
                    type="button"
                    className="btn-danger"
                    disabled={Boolean(pending)}
                    onClick={() => run('staff.absent', {}, `${called.ref} marqué absent.`)}
                  >
                    Absent
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="tiny muted">
                  {presentCount > 0
                    ? `${presentCount} client${presentCount > 1 ? 's' : ''} présent${presentCount > 1 ? 's' : ''} pour vous`
                    : 'Aucun client présent pour vous'}
                  {remoteCount > 0
                    ? ` · ${remoteCount} à distance (pas encore arrivé${remoteCount > 1 ? 's' : ''})`
                    : ''}
                </div>
                <div className="barber-actions">
                  <button
                    type="button"
                    className="btn"
                    disabled={!free || Boolean(pending)}
                    onClick={() =>
                      run<StaffTicket>(
                        'staff.callNext',
                        { idemKey: newIdemKey() },
                        (t) => `${t.ref} · ${t.name} est appelé.`,
                      )
                    }
                  >
                    Appeler le suivant présent
                  </button>
                </div>
              </>
            )}
            {feedback && (
              <p className={feedback.tone === 'ok' ? 'form-ok' : 'form-error'} role="status">
                {feedback.text}
              </p>
            )}
          </article>
        </section>

        <section className="stack area-queue">
          <div className="row-between">
            <h2>Ma file</h2>
            <span className="tiny muted">
              {query.updatedAt ? `Mis à jour à ${formatClock(query.updatedAt)}` : ''}
              {query.error ? ` · ${query.error.message}` : ''}
            </span>
          </div>
          {eligible.length === 0 && <div className="panel tiny muted">Personne n’attend pour vous.</div>}
          {eligible.map((ticket, index) => (
            <article key={ticket.id} className="queue-item">
              <header className="row-between">
                <div>
                  <strong>
                    {index + 1}. {ticket.ref} · {ticket.name}
                  </strong>
                  <div className="sub">
                    {serviceName(ticket.serviceId)} ·{' '}
                    {ticket.preference === 'first'
                      ? 'Premier disponible'
                      : `Demande ${staffName(ticket.preferredStaffId)}`}
                  </div>
                  <div className="badge-row">
                    <span className={`source-badge src-${ticket.source}`}>
                      {SOURCE_LABEL[ticket.source]}
                    </span>
                    <span className={`status-pill ${ticket.present ? 'ok' : 'wait'}`}>
                      {ticket.present ? 'Présent' : 'À distance'}
                    </span>
                    {ticket.notifiedAt && <span className="tiny muted">Prévenu</span>}
                  </div>
                </div>
                <div className="queue-actions">
                  {ticket.present && free && (
                    <button
                      type="button"
                      className="btn btn-small"
                      disabled={Boolean(pending)}
                      onClick={() =>
                        run('staff.call', { ticketId: ticket.id }, `${ticket.ref} est appelé.`)
                      }
                    >
                      Appeler
                    </button>
                  )}
                  {!ticket.notifiedAt && (
                    <button
                      type="button"
                      className="btn-ghost btn-small"
                      disabled={Boolean(pending)}
                      onClick={() =>
                        run('staff.notify', { ticketId: ticket.id }, `${ticket.ref} est prévenu.`)
                      }
                    >
                      Prévenir
                    </button>
                  )}
                </div>
              </header>
            </article>
          ))}
          {others > 0 && (
            <p className="tiny muted">
              {others} autre{others > 1 ? 's' : ''} client{others > 1 ? 's' : ''} attend
              {others > 1 ? 'ent' : ''} un service ou un membre de l’équipe différent.
            </p>
          )}

          {showWalkIn ? (
            <WalkInForm
              salon={salon}
              disabled={Boolean(pending)}
              onSubmit={(args) =>
                run<StaffTicket>('staff.walkin', args, (t) => `${t.ref} · ${t.name} ajouté à la file.`)
              }
            />
          ) : (
            <button type="button" className="btn-ghost" onClick={() => setShowWalkIn(true)}>
              Ajouter un client sur place
            </button>
          )}
        </section>
      </div>
    </StaffShell>
  )
}
