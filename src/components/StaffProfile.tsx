import { useEffect, useMemo, useState } from 'react'
import {
  barberRating,
  FEEDBACK_LABEL,
  formatRating,
} from '../logic/feedback'
import { formatPhoneDisplay } from '../logic/phone'
import { liveRemainingMinutes } from '../logic/time'
import { useApp } from '../store/AppStore'
import { BackArrow } from './BackArrow'

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

const ROLE_LABEL = {
  admin: 'Gérant',
  barber: 'Coiffeur',
  client: 'Client',
} as const

type StaffTab = 'overview' | 'stats'

function startOfLocalDay(ts: number) {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function startOfLocalMonth(ts: number) {
  const d = new Date(ts)
  d.setDate(1)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function ticketStamp(ticket: { completedAt: number | null; createdAt: number }) {
  return ticket.completedAt ?? ticket.createdAt
}

export function StaffProfile() {
  const { state, session, logout, closeAccountProfile } = useApp()
  const [now, setNow] = useState(Date.now())
  const [tab, setTab] = useState<StaffTab>('overview')

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const clientStats = useMemo(() => {
    const dayStart = startOfLocalDay(now)
    const weekStart = dayStart - 6 * 24 * 60 * 60 * 1000
    const monthStart = startOfLocalMonth(now)
    const completed = state.tickets.filter((t) => t.status === 'completed')

    const countSince = (from: number) =>
      completed.filter((t) => ticketStamp(t) >= from).length

    return {
      today: countSince(dayStart),
      last7: countSince(weekStart),
      month: countSince(monthStart),
    }
  }, [now, state.tickets])

  if (!session || session.role === 'client') return null

  const barber =
    session.role === 'barber'
      ? state.barbers.find((b) => b.id === session.barberId)
      : null

  const myRating = barber
    ? barberRating(state.feedbacks, barber.id)
    : null
  const myReviews = barber
    ? state.feedbacks
        .filter((f) => f.barberId === barber.id)
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 8)
    : []

  const activeBarbers = state.barbers.filter((b) => b.active).length
  const waiting = state.tickets.filter(
    (t) => t.status === 'waiting' || t.status === 'called',
  ).length

  const adminTabs: { id: StaffTab; label: string }[] = [
    { id: 'overview', label: 'Compte' },
    { id: 'stats', label: 'Stats' },
  ]

  return (
    <div className="screen-enter profile-page">
      <div className="profile-top">
        <BackArrow onClick={closeAccountProfile} label="Retour" />
      </div>

      <header className="profile-identity">
        <span className="profile-avatar" aria-hidden>
          {initials(session.name)}
        </span>
        <div className="profile-identity-text">
          <p className="eyebrow">Profil {ROLE_LABEL[session.role]}</p>
          <h1>{session.name}</h1>
          <p className="profile-identity-meta">
            {formatPhoneDisplay(session.phone)}
            {session.city ? ` · ${session.city}` : ''}
          </p>
        </div>
      </header>

      {session.role === 'admin' && (
        <div className="profile-stats admin-profile-stats" role="group" aria-label="Salon">
          <div className="profile-stat profile-stat-wide">
            <span className="tiny muted">Salon</span>
            <strong className="profile-salon-name">{state.salon.name}</strong>
            <span className="tiny muted">{state.salon.city}</span>
          </div>
          <div className="profile-stat">
            <span className="tiny muted">Équipe</span>
            <strong>{activeBarbers}</strong>
            <span className="tiny muted">actifs</span>
          </div>
          <div className="profile-stat">
            <span className="tiny muted">File</span>
            <strong>{waiting}</strong>
            <span className="tiny muted">en attente</span>
          </div>
        </div>
      )}

      {session.role === 'barber' && barber && myRating && (
        <div className="profile-stats admin-profile-stats" role="group" aria-label="Fauteuil">
          <div className="profile-stat profile-stat-wide">
            <span className="tiny muted">Note clients</span>
            <strong className="profile-salon-name">
              {formatRating(myRating.average)}
            </strong>
            <span className="tiny muted">
              {myRating.count === 0
                ? 'Aucun avis pour le moment'
                : `${myRating.count} avis · ${myRating.good} bons · ${myRating.bad} mauvais`}
            </span>
          </div>
          <div className="profile-stat">
            <span className="tiny muted">Statut</span>
            <strong style={{ fontSize: '1.05rem' }}>
              {barber.workStatus === 'serving'
                ? 'Service'
                : barber.workStatus === 'available'
                  ? 'Libre'
                  : 'Pause'}
            </strong>
            <span className="tiny muted">
              {barber.workStatus === 'serving'
                ? `~${liveRemainingMinutes(barber, now)} min`
                : barber.active
                  ? 'Actif'
                  : 'Inactif'}
            </span>
          </div>
          <div className="profile-stat">
            <span className="tiny muted">Salon</span>
            <strong style={{ fontSize: '1.05rem' }}>{state.salon.name}</strong>
            <span className="tiny muted">{state.salon.city}</span>
          </div>
        </div>
      )}

      {session.role === 'admin' && (
        <div className="profile-tabs cols-2" role="tablist" aria-label="Profil gérant">
          {adminTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              className={`profile-tab ${tab === item.id ? 'active' : ''}`}
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <div className="profile-panel-body">
        {session.role === 'admin' && tab === 'stats' ? (
          <div className="profile-stack">
            <section className="profile-block">
              <h2 className="profile-block-title">Clients servis</h2>
              <div className="profile-stats admin-client-stats" role="group" aria-label="Stats clients">
                <div className="profile-stat">
                  <span className="tiny muted">Aujourd’hui</span>
                  <strong>{clientStats.today}</strong>
                  <span className="tiny muted">clients</span>
                </div>
                <div className="profile-stat">
                  <span className="tiny muted">7 derniers jours</span>
                  <strong>{clientStats.last7}</strong>
                  <span className="tiny muted">clients</span>
                </div>
                <div className="profile-stat">
                  <span className="tiny muted">Ce mois</span>
                  <strong>{clientStats.month}</strong>
                  <span className="tiny muted">clients</span>
                </div>
              </div>
              <p className="profile-help">
                Coupes terminées au salon (app + walk-in).
              </p>
            </section>
          </div>
        ) : (
          <div className="profile-stack">
            <section className="profile-block">
              <h2 className="profile-block-title">Coordonnées</h2>
              <dl className="profile-fields">
                <div>
                  <dt>Nom</dt>
                  <dd>{session.name}</dd>
                </div>
                <div>
                  <dt>Téléphone</dt>
                  <dd>{formatPhoneDisplay(session.phone)}</dd>
                </div>
                <div>
                  <dt>Rôle</dt>
                  <dd>{ROLE_LABEL[session.role]}</dd>
                </div>
                <div>
                  <dt>Salon</dt>
                  <dd>
                    {state.salon.name} · {state.salon.city}
                  </dd>
                </div>
                {barber && (
                  <div>
                    <dt>Compte coiffeur</dt>
                    <dd>{barber.active ? 'Actif' : 'Désactivé'}</dd>
                  </div>
                )}
                {barber && myRating && (
                  <div>
                    <dt>Note moyenne</dt>
                    <dd>
                      {formatRating(myRating.average)}
                      {myRating.count > 0
                        ? ` (${myRating.count} avis)`
                        : ' (aucun avis)'}
                    </dd>
                  </div>
                )}
              </dl>
            </section>

            {session.role === 'barber' && (
              <section className="profile-block">
                <h2 className="profile-block-title">Derniers avis</h2>
                {myReviews.length === 0 ? (
                  <p className="profile-help">
                    Les bons et mauvais avis clients apparaîtront ici.
                  </p>
                ) : (
                  <ul className="profile-review-list">
                    {myReviews.map((item) => (
                      <li key={item.id} className="profile-review-row">
                        <div>
                          <strong>{FEEDBACK_LABEL[item.kind]}</strong>
                          <p className="tiny muted">
                            {item.clientLabel}
                            {item.comment ? ` · ${item.comment}` : ''}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            <section className="profile-block soft">
              <h2 className="profile-block-title">Accès</h2>
              <p className="profile-help">
                {session.role === 'admin'
                  ? 'Espace gérant : file, menu, avis, équipe, walk-ins et stats du salon.'
                  : 'Espace coiffeur : appeler, servir et suivre votre note clients.'}
              </p>
            </section>
          </div>
        )}
      </div>

      <button type="button" className="profile-logout" onClick={logout}>
        Déconnexion
      </button>
    </div>
  )
}
