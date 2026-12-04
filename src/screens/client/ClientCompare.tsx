import {
  estimateWait,
  formatUpdatedAt,
  formatWait,
} from '../../logic/queue'
import { useApp } from '../../store/AppStore'

export function ClientCompare() {
  const {
    state,
    selectPreference,
    selectUsualBarber,
    takeTicket,
    setClientStep,
  } = useApp()

  const service =
    state.services.find((s) => s.id === state.selectedServiceId) ??
    state.services[0]
  const activeBarbers = state.barbers.filter((b) => b.active)
  const usualId =
    state.selectedUsualBarberId &&
    activeBarbers.some((b) => b.id === state.selectedUsualBarberId)
      ? state.selectedUsualBarberId
      : activeBarbers[0]?.id ?? null
  const usualBarber = activeBarbers.find((b) => b.id === usualId)

  const usual = estimateWait(state, 'usual', service.id, usualId)
  const first = estimateWait(state, 'first_available', service.id, null)

  return (
    <>
      <button
        type="button"
        className="btn-ghost back-btn"
        onClick={() => setClientStep('service')}
      >
        ← Services
      </button>

      <p className="eyebrow">{service.name}</p>
      <h1>Deux options d’attente</h1>
      <p className="lead">
        Choisissez avant de prendre votre place dans la file.
      </p>
      <p className="tiny muted" style={{ margin: 0 }}>
        Mis à jour à {formatUpdatedAt(state.lastEstimateUpdatedAt)}
      </p>

      {activeBarbers.length > 1 && (
        <label className="form-row">
          <span className="tiny muted">Mon coiffeur habituel</span>
          <select
            value={usualId ?? ''}
            onChange={(e) => selectUsualBarber(e.target.value)}
          >
            {activeBarbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="stack">
        <button
          type="button"
          className={`choice-card ${state.selectedPreference === 'usual' ? 'selected' : ''}`}
          onClick={() => selectPreference('usual')}
          disabled={!usualBarber}
        >
          <div className="row-between">
            <strong>
              {usualBarber?.name ?? 'Coiffeur'} · Mon coiffeur habituel
            </strong>
            {state.selectedPreference === 'usual' && (
              <span className="status-pill ok">Choisi</span>
            )}
          </div>
          <div className={`wait-value ${usual.canComeNow ? 'now' : ''}`}>
            {formatWait(usual)}
          </div>
          <div className="meta">
            {usual.canComeNow
              ? 'Ce coiffeur peut vous prendre maintenant'
              : `${usual.peopleAhead} client(s) devant dans sa file`}
          </div>
        </button>

        <button
          type="button"
          className={`choice-card ${state.selectedPreference === 'first_available' ? 'selected' : ''}`}
          onClick={() => selectPreference('first_available')}
        >
          <div className="row-between">
            <strong>Premier coiffeur disponible</strong>
            {state.selectedPreference === 'first_available' && (
              <span className="status-pill ok">Choisi</span>
            )}
          </div>
          <div className={`wait-value ${first.canComeNow ? 'now' : ''}`}>
            {formatWait(first)}
          </div>
          <div className="meta">
            {first.canComeNow
              ? 'Un coiffeur est libre maintenant'
              : `Meilleure option · ${first.peopleAhead} devant au mieux`}
          </div>
        </button>
      </div>

      <div className="footer-actions">
        <button
          type="button"
          className="btn"
          disabled={!state.selectedPreference}
          onClick={takeTicket}
        >
          Prendre ma place
        </button>
      </div>
    </>
  )
}
