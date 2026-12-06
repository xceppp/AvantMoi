import { useEffect, useMemo, useState } from 'react'
import { BackArrow } from '../../components/BackArrow'
import { POINTS_PER_CUT, REWARD_CATALOG } from '../../data/rewards'
import { formatPhoneDisplay } from '../../logic/phone'
import { listFloors } from '../../logic/shops'
import { useApp } from '../../store/AppStore'
import type { ClientProfileTab } from '../../types'

function formatDate(ts: number) {
  return new Intl.DateTimeFormat('fr-MA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(ts)
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

const TABS: { id: ClientProfileTab; label: string }[] = [
  { id: 'overview', label: 'Compte' },
  { id: 'cuts', label: 'Coupes' },
  { id: 'rewards', label: 'Extras' },
]

export function ClientProfile() {
  const {
    state,
    session,
    closeAccountProfile,
    redeemReward,
    markRedemptionUsed,
    logout,
  } = useApp()
  const [tab, setTab] = useState<ClientProfileTab>(state.clientProfileTab)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    setTab(state.clientProfileTab)
  }, [state.clientProfileTab])

  const history = useMemo(
    () =>
      listFloors(state)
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
        ),
    [session, state],
  )

  const completedCuts = history.filter(
    ({ ticket }) => ticket.status === 'completed',
  ).length

  const myRedemptions = useMemo(
    () =>
      state.redemptions
        .filter((r) => r.accountId === session?.id)
        .sort((a, b) => b.createdAt - a.createdAt),
    [session?.id, state.redemptions],
  )

  const activeVouchers = myRedemptions.filter((r) => r.status === 'active')
  const activeOffers = REWARD_CATALOG.filter((r) => r.active)

  function onRedeem(rewardId: string) {
    const result = redeemReward(rewardId)
    if (!result.ok) {
      setMessage(result.error)
      return
    }
    setMessage(`Extra réservé : ${result.title}. Montrez-le au salon.`)
    setTab('rewards')
  }

  if (!session) return null

  return (
    <div className="screen-enter profile-page">
      <div className="profile-top">
        <BackArrow onClick={closeAccountProfile} label="Retour au menu" />
      </div>

      <header className="profile-identity">
        <span className="profile-avatar" aria-hidden>
          {initials(session.name)}
        </span>
        <div className="profile-identity-text">
          <p className="eyebrow">Profil client</p>
          <h1>{session.name}</h1>
          <p className="profile-identity-meta">
            {formatPhoneDisplay(session.phone)}
            {session.city ? ` · ${session.city}` : ''}
          </p>
        </div>
      </header>

      <div className="profile-stats" role="group" aria-label="Points fidélité">
        <div className="profile-stat">
          <span className="tiny muted">Solde</span>
          <strong>{session.loyaltyPoints}</strong>
          <span className="tiny muted">points</span>
        </div>
        <div className="profile-stat">
          <span className="tiny muted">Gagnés</span>
          <strong>{session.pointsEarnedTotal}</strong>
          <span className="tiny muted">points</span>
        </div>
        <div className="profile-stat">
          <span className="tiny muted">Coupes</span>
          <strong>{completedCuts}</strong>
          <span className="tiny muted">passées</span>
        </div>
      </div>

      <div className="profile-tabs" role="tablist" aria-label="Sections profil">
        {TABS.map((item) => (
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

      {message && <p className="profile-toast">{message}</p>}

      <div className="profile-panel-body">
        {tab === 'overview' && (
          <div className="profile-stack">
            <section className="profile-block">
              <h2 className="profile-block-title">Coordonnées</h2>
              <dl className="profile-fields">
                <div>
                  <dt>Nom complet</dt>
                  <dd>{session.name}</dd>
                </div>
                <div>
                  <dt>Téléphone</dt>
                  <dd>{formatPhoneDisplay(session.phone)}</dd>
                </div>
                <div>
                  <dt>Ville</dt>
                  <dd>{session.city ?? '—'}</dd>
                </div>
              </dl>
            </section>

            <section className="profile-block soft">
              <h2 className="profile-block-title">Fidélité</h2>
              <p className="profile-help">
                Chaque coupe terminée rapporte{' '}
                <strong>{POINTS_PER_CUT} points</strong>. Échangez-les dans
                Extras contre un soin visage, un thé ou une finition proposée
                par les salons.
              </p>
            </section>
          </div>
        )}

        {tab === 'cuts' && (
          <div className="profile-stack">
            {history.length === 0 ? (
              <section className="profile-block soft">
                <p className="profile-help" style={{ margin: 0 }}>
                  Aucune coupe pour le moment. Après un passage terminé, +
                  {POINTS_PER_CUT} points rejoignent votre solde.
                </p>
              </section>
            ) : (
              <ul className="profile-timeline">
                {history.map(({ ticket, shopName }) => {
                  const floor = listFloors(state).find((shop) =>
                    shop.tickets.some((item) => item.id === ticket.id),
                  )
                  const service =
                    floor?.services.find((s) => s.id === ticket.serviceId)
                      ?.name ?? 'Service'
                  const barber =
                    floor?.barbers.find(
                      (b) => b.id === ticket.assignedBarberId,
                    ) ??
                    floor?.barbers.find(
                      (b) => b.id === ticket.preferredBarberId,
                    )
                  const when = ticket.completedAt ?? ticket.createdAt
                  const statusLabel =
                    ticket.status === 'completed'
                      ? 'Terminé'
                      : ticket.status === 'cancelled'
                        ? 'Annulé'
                        : 'Absent'

                  return (
                    <li key={ticket.id} className="profile-timeline-item">
                      <div className="profile-timeline-main">
                        <strong>{service}</strong>
                        <span
                          className={`status-pill ${
                            ticket.status === 'completed' ? 'ok' : 'neutral'
                          }`}
                        >
                          {statusLabel}
                        </span>
                      </div>
                      <p className="tiny muted">
                        {shopName}
                        {barber ? ` · ${barber.name}` : ''}
                      </p>
                      <div className="profile-timeline-foot">
                        <span className="tiny muted">{formatDate(when)}</span>
                        {ticket.status === 'completed' && (
                          <span className="points-chip">
                            +{ticket.pointsAwarded ?? POINTS_PER_CUT} pts
                          </span>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}

        {tab === 'rewards' && (
          <div className="profile-stack">
            {activeVouchers.length > 0 && (
              <section className="profile-block">
                <h2 className="profile-block-title">À présenter</h2>
                <div className="profile-offer-list">
                  {activeVouchers.map((item) => (
                    <article
                      key={item.id}
                      className="profile-offer voucher"
                    >
                      <div className="profile-offer-head">
                        <strong>{item.title}</strong>
                        <span className="points-chip">
                          {item.pointsSpent} pts
                        </span>
                      </div>
                      <p className="tiny muted">{item.shopName}</p>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => markRedemptionUsed(item.id)}
                      >
                        Marquer comme utilisé
                      </button>
                    </article>
                  ))}
                </div>
              </section>
            )}

            <section className="profile-block">
              <div className="profile-block-head">
                <h2 className="profile-block-title">Catalogue</h2>
                <span className="tiny muted">
                  Solde {session.loyaltyPoints} pts
                </span>
              </div>
              <p className="profile-help">
                Offres dès 10 points chez les salons partenaires.
              </p>
              <div className="profile-offer-list">
                {activeOffers.map((offer) => {
                  const canAfford = session.loyaltyPoints >= offer.pointsCost
                  return (
                    <article key={offer.id} className="profile-offer">
                      <div className="profile-offer-head">
                        <strong>{offer.title}</strong>
                        <span className="points-chip">
                          {offer.pointsCost} pts
                        </span>
                      </div>
                      <p className="tiny muted">{offer.shopName}</p>
                      <p className="profile-offer-desc">{offer.description}</p>
                      <button
                        type="button"
                        className="btn"
                        disabled={!canAfford}
                        onClick={() => onRedeem(offer.id)}
                      >
                        {canAfford ? 'Échanger' : 'Points insuffisants'}
                      </button>
                    </article>
                  )
                })}
              </div>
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
