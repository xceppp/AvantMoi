import { BackArrow } from '../../components/BackArrow'
import { estimateWait, formatUpdatedAt, formatWait } from '../../logic/queue'
import { findOpenTicket } from '../../logic/shops'
import { useApp } from '../../store/AppStore'
import type { TicketPreference } from '../../types'
import { DemoQueueNote } from '../demo/DemoChrome'
import { ClientSteps } from './ClientSteps'
import { ShopBar } from './ShopBar'
import { useShopFloor } from './useShopFloor'

export function ClientCompare() {
  const {
    state,
    session,
    selectPreference,
    selectUsualBarber,
    takeTicket,
    setClientStep,
    focusMyTicket,
  } = useApp()
  const floor = useShopFloor()

  if (!floor) return null

  const service =
    floor.services.find((s) => s.id === state.selectedServiceId) ??
    floor.services[0]
  const activeBarbers = floor.barbers.filter((b) => b.active)
  const usualId =
    state.selectedUsualBarberId &&
    activeBarbers.some((b) => b.id === state.selectedUsualBarberId)
      ? state.selectedUsualBarberId
      : (activeBarbers[0]?.id ?? null)
  const usualBarber = activeBarbers.find((b) => b.id === usualId)
  const severalBarbers = activeBarbers.length > 1
  const open = findOpenTicket(state, session?.id ?? null)

  const usual = estimateWait(floor, 'usual', service.id, usualId)
  const first = estimateWait(floor, 'first_available', service.id, null)

  function choose(preference: TicketPreference) {
    selectPreference(preference)
    takeTicket(preference)
  }

  return (
    <>
      <ShopBar />
      <ClientSteps current={2} />
      <BackArrow onClick={() => setClientStep('home')} label="Changer de coupe" />

      <DemoQueueNote />
      <p className="eyebrow">{service.name}</p>
      <h1>Combien de temps attendre ?</h1>
      <p className="lead">
        {severalBarbers
          ? 'Deux façons de prendre votre place. Chaque bouton vous inscrit tout de suite.'
          : 'Voici l’attente pour cette coupe. Le bouton vous inscrit tout de suite.'}
      </p>
      {open && (
        <button type="button" className="open-ticket-card" onClick={focusMyTicket}>
          <span>Vous avez déjà une place en cours</span>
          <strong>Voir ma place</strong>
        </button>
      )}

      {severalBarbers && (
        <div className="stack">
          <span className="tiny muted">
            Le coiffeur que vous voulez attendre
          </span>
          <div className="barber-picks" role="radiogroup" aria-label="Coiffeur">
            {activeBarbers.map((barber) => (
              <button
                key={barber.id}
                type="button"
                role="radio"
                aria-checked={barber.id === usualId}
                className={`chip ${barber.id === usualId ? 'active' : ''}`}
                onClick={() => selectUsualBarber(barber.id)}
              >
                {barber.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={`card-grid ${severalBarbers ? 'cols-2' : ''}`}>
        <article className="wait-choice">
          <p className="eyebrow">Attendre un coiffeur</p>
          <h2>{usualBarber?.name ?? 'Coiffeur'}</h2>
          <p className={`wait-value ${usual.canComeNow ? 'now' : ''}`}>
            {usualBarber ? formatWait(usual) : 'Indisponible'}
          </p>
          <p className="meta">
            {usual.canComeNow
              ? `${usualBarber?.name ?? 'Ce coiffeur'} peut vous prendre tout de suite. Vous restez dans sa file.`
              : `${usual.peopleAhead} personne(s) avant vous, uniquement chez ${usualBarber?.name ?? 'ce coiffeur'}.`}
          </p>
          <button
            type="button"
            className="btn"
            disabled={!usualBarber || Boolean(open)}
            onClick={() => choose('usual')}
          >
            {open ? 'Place déjà prise' : `Je choisis ${usualBarber?.name ?? 'ce coiffeur'}`}
          </button>
        </article>

        {severalBarbers && (
          <article className="wait-choice">
            <p className="eyebrow">Partir plus vite</p>
            <h2>Le premier libre</h2>
            <p className={`wait-value ${first.canComeNow ? 'now' : ''}`}>
              {formatWait(first)}
            </p>
            <p className="meta">
              {first.canComeNow
                ? 'Un coiffeur est déjà libre. Vous ne choisissez pas lequel.'
                : `${first.peopleAhead} personne(s) avant vous dans la file la plus courte.`}
            </p>
            <button
              type="button"
              className="btn"
              disabled={Boolean(open)}
              onClick={() => choose('first_available')}
            >
              {open ? 'Place déjà prise' : 'Je prends le plus rapide'}
            </button>
          </article>
        )}
      </div>

      <p className="tiny muted">
        Estimation à {formatUpdatedAt(state.lastEstimateUpdatedAt)}
      </p>
    </>
  )
}
