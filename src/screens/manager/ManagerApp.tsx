import { useEffect, useState } from 'react'
import { FEEDBACK_LABEL } from '../../logic/feedback'
import {
  SOURCE_LABEL,
  STAFF_STATUS_LABEL,
  STAFF_STATUS_TONE,
  formatClock,
} from '../../platform/client/labels'
import { usePlatformQuery } from '../../platform/client/PlatformProvider'
import { useSalonTheme } from '../../platform/client/salonTheme'
import type { StaffSessionInfo } from '../../platform/client/staffSession'
import type { ManagerView, StaffTicket } from '../../platform/types'
import { StaffShell } from '../staff/StaffShell'
import { useStaffActions } from '../staff/useStaffActions'
import { WalkInForm } from '../staff/WalkInForm'
import { ManagerSalon } from './ManagerSalon'
import { ManagerServices } from './ManagerServices'
import { ManagerTeam } from './ManagerTeam'

type Tab = 'queue' | 'team' | 'services' | 'salon' | 'avis'

const TABS: { id: Tab; label: string }[] = [
  { id: 'queue', label: 'File' },
  { id: 'team', label: 'Personnel' },
  { id: 'services', label: 'Services' },
  { id: 'salon', label: 'Salon & borne' },
  { id: 'avis', label: 'Avis' },
]

const STATUS_TEXT: Record<string, string> = {
  completed: 'Terminé',
  cancelled: 'Annulé',
  absent: 'Absent',
  expired: 'Expiré',
}

export function ManagerApp({
  session,
  onLogout,
  onExpired,
}: {
  session: StaffSessionInfo
  onLogout: () => void
  onExpired: () => void
}) {
  const query = usePlatformQuery<ManagerView>('staff.view', {}, { auth: { token: session.token } })
  useSalonTheme(query.data?.salon.category)
  const actions = useStaffActions(session.token, query.refresh)
  const { run, pending, feedback } = actions
  const [tab, setTab] = useState<Tab>('queue')

  useEffect(() => {
    if (query.error?.code === 'auth') onExpired()
  }, [onExpired, query.error])

  const view = query.data
  if (!view || !('settings' in view)) {
    return (
      <StaffShell onLogout={onLogout}>
        <p className="lead">{query.error ? query.error.message : 'Chargement du salon…'}</p>
      </StaffShell>
    )
  }

  const salon = view.salon
  const serviceName = (id: string) =>
    view.servicesAll.find((s) => s.id === id)?.name ?? 'Service'
  const staffName = (id: string | null) =>
    view.staffFull.find((s) => s.id === id)?.name ?? '—'
  const waiting = view.tickets.filter((t) => t.status === 'waiting')
  const remote = waiting.filter((t) => !t.present).length

  function ticketState(t: StaffTicket) {
    if (t.status === 'called') return `Appelé par ${staffName(t.assignedStaffId)}`
    if (t.status === 'in_service') return `En service avec ${staffName(t.assignedStaffId)}`
    return t.present ? 'Présent' : 'À distance'
  }

  return (
    <StaffShell onLogout={onLogout}>
      <p className="eyebrow">{salon.name} · Gérant</p>
      <h1>Bonjour {view.me.name.split(' ')[0]}</h1>
      <p className="lead">
        {waiting.length} en attente{remote > 0 ? `, dont ${remote} à distance` : ''} ·{' '}
        {salon.staff.filter((s) => s.status !== 'off').length} membre(s) de l’équipe au travail
      </p>

      <div className="admin-tabs" role="tablist">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`admin-tab ${tab === item.id ? 'active' : ''}`}
            onClick={() => {
              setTab(item.id)
              actions.setFeedback(null)
            }}
          >
            {item.label}
            {item.id === 'avis' && view.feedbacks.length > 0 ? ` (${view.feedbacks.length})` : ''}
          </button>
        ))}
      </div>

      {feedback && (
        <p className={feedback.tone === 'ok' ? 'form-ok' : 'form-error'} role="status">
          {feedback.text}
        </p>
      )}

      {tab === 'queue' && (
        <div className="stack">
          <div className="staff-board">
            {salon.staff.map((member) => {
              const current = view.tickets.find(
                (t) => t.assignedStaffId === member.id && t.status !== 'waiting',
              )
              return (
                <div key={member.id} className="panel staff-card">
                  <strong>{member.name}</strong>
                  <span className={`status-pill ${STAFF_STATUS_TONE[member.status]}`}>
                    {STAFF_STATUS_LABEL[member.status]}
                  </span>
                  <span className="tiny muted">
                    {current ? `${current.ref} · ${current.name}` : 'Aucun client'}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="row-between">
            <h2>File du salon</h2>
            <span className="tiny muted">
              {query.updatedAt ? `Mis à jour à ${formatClock(query.updatedAt)}` : ''}
              {query.error ? ` · ${query.error.message}` : ''}
            </span>
          </div>
          {view.tickets.length === 0 && <div className="panel tiny muted">File vide.</div>}
          {view.tickets.map((t) => (
            <article key={t.id} className="queue-item">
              <header className="row-between">
                <div>
                  <strong>
                    {t.ref} · {t.name}
                  </strong>
                  <div className="sub">
                    {serviceName(t.serviceId)} ·{' '}
                    {t.preference === 'first'
                      ? 'Premier disponible'
                      : `Demande ${staffName(t.preferredStaffId)}`}
                  </div>
                  <div className="badge-row">
                    <span className={`source-badge src-${t.source}`}>{SOURCE_LABEL[t.source]}</span>
                    <span
                      className={`status-pill ${t.status !== 'waiting' ? 'ok' : t.present ? 'ok' : 'wait'}`}
                    >
                      {ticketState(t)}
                    </span>
                    <span className="tiny muted">pris à {formatClock(t.createdAt)}</span>
                  </div>
                </div>
                {t.status === 'waiting' && (
                  <div className="queue-actions">
                    {!t.present && (
                      <button
                        type="button"
                        className="btn-secondary btn-small"
                        disabled={Boolean(pending)}
                        onClick={() =>
                          run('manager.markPresent', { ticketId: t.id }, `${t.ref} marqué arrivé.`)
                        }
                      >
                        Marquer arrivé
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-ghost btn-small"
                      disabled={Boolean(pending)}
                      onClick={() => {
                        if (window.confirm(`Retirer ${t.ref} · ${t.name} de la file ?`)) {
                          void run('manager.remove', { ticketId: t.id }, `${t.ref} retiré.`)
                        }
                      }}
                    >
                      Retirer
                    </button>
                  </div>
                )}
              </header>
            </article>
          ))}

          <WalkInForm
            salon={salon}
            disabled={Boolean(pending)}
            onSubmit={(args) =>
              run<StaffTicket>('staff.walkin', args, (t) => `${t.ref} · ${t.name} ajouté à la file.`)
            }
          />

          {view.recent.length > 0 && (
            <>
              <h2>Derniers passages</h2>
              {view.recent.slice(0, 8).map((t) => (
                <div key={t.id} className="history-line">
                  <span>
                    {t.ref} · {t.name} · {serviceName(t.serviceId)}
                  </span>
                  <span className="tiny muted">
                    {STATUS_TEXT[t.status] ?? t.status}
                    {t.assignedStaffId ? ` · ${staffName(t.assignedStaffId)}` : ''}
                  </span>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {tab === 'team' && <ManagerTeam view={view} run={run} pending={Boolean(pending)} />}
      {tab === 'services' && <ManagerServices view={view} run={run} pending={Boolean(pending)} />}
      {tab === 'salon' && <ManagerSalon view={view} run={run} pending={Boolean(pending)} />}

      {tab === 'avis' && (
        <div className="stack">
          {view.feedbacks.length === 0 && <div className="panel tiny muted">Aucun avis pour le moment.</div>}
          {view.feedbacks.map((f) => (
            <article key={f.id} className="queue-item">
              <strong>
                {FEEDBACK_LABEL[f.kind]} · {f.label}
              </strong>
              <div className="sub">
                {f.staffName ? `Avec ${f.staffName} · ` : ''}
                {new Intl.DateTimeFormat('fr-MA', { dateStyle: 'medium', timeStyle: 'short' }).format(
                  f.createdAt,
                )}
              </div>
              {f.comment && <p className="tiny">{f.comment}</p>}
            </article>
          ))}
        </div>
      )}
    </StaffShell>
  )
}

export type RunAction = ReturnType<typeof useStaffActions>['run']
