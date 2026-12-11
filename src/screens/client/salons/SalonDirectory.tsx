import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CATEGORY_SINGLE,
  KIND_LABEL,
  freeStaffFor,
  hoursSummary,
  waitingCount,
} from '../../../platform/client/labels'
import { usePlatform, usePlatformQuery } from '../../../platform/client/PlatformProvider'
import { estimateWait, formatRange } from '../../../platform/estimate'
import type { PublicSalon, ServiceKind } from '../../../platform/types'
import { StepTrail } from '../../../components/StepTrail'
import { AUDIENCE, useClientAudience } from '../audience'
import { CLIENT_STEPS, useClientBase } from './paths'

function salonStatus(salon: PublicSalon, kind: ServiceKind | null) {
  if (!salon.openNow) return { tone: 'neutral', text: 'Fermé en ce moment' }
  const services = salon.services.filter((s) => kind === null || s.kind === kind)
  const walkin = services.filter((s) => s.mode !== 'appointment')
  if (walkin.length === 0) return { tone: 'neutral', text: 'Sur rendez-vous' }
  if (salon.capacityLeft === 0) return { tone: 'wait', text: 'File complète' }
  const service = walkin[0]
  if (freeStaffFor(salon, service.id).length > 0 && waitingCount(salon) === 0) {
    return { tone: 'ok', text: 'Disponible maintenant' }
  }
  const estimate = estimateWait(
    salon,
    { serviceId: service.id, preference: 'first', staffId: null },
    Date.now(),
  )
  if (!estimate.available) return { tone: 'neutral', text: 'Équipe indisponible' }
  if (estimate.now) return { tone: 'ok', text: 'Disponible maintenant' }
  return {
    tone: 'wait',
    text: `${estimate.peopleAhead} en attente · ${formatRange(estimate)}`,
  }
}

export function SalonDirectory() {
  const navigate = useNavigate()
  const base = useClientBase()
  const { mode } = usePlatform()
  const audience = AUDIENCE[useClientAudience()]
  const [kind, setKind] = useState<ServiceKind | null>(null)
  const { data, error, loading } = usePlatformQuery<PublicSalon[]>('salons.list', {}, {
    intervalMs: 5000,
  })

  const salons = useMemo(
    () =>
      (data ?? []).filter(
        (salon) =>
          audience.categories.includes(salon.category) &&
          (kind === null || salon.services.some((s) => s.kind === kind)),
      ),
    [audience, data, kind],
  )

  return (
    <section className="salon-directory" aria-label={audience.directoryTitle}>
      <div className="row-between">
        <h2>{audience.directoryTitle}</h2>
        {data && <span className="tiny muted">File en direct</span>}
      </div>
      <StepTrail steps={CLIENT_STEPS} current={0} />

      <div className="chip-row" role="group" aria-label="Service" data-guide="filters">
        {audience.kinds.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={kind === id}
            className={`chip chip-small ${kind === id ? 'active' : ''}`}
            onClick={() => setKind(kind === id ? null : id)}
          >
            {KIND_LABEL[id]}
          </button>
        ))}
      </div>

      {error && !data && (
        <div className="panel form-error">{error.message}</div>
      )}
      {loading && !data && <div className="panel tiny muted">Chargement des salons…</div>}
      {data && salons.length === 0 && (
        <div className="panel tiny muted">
          Aucun salon ne correspond à ce filtre pour l’instant.
        </div>
      )}

      <div className="salon-list" data-guide="salons">
        {salons.map((salon) => {
          const status = salonStatus(salon, kind)
          return (
            <button
              key={salon.id}
              type="button"
              className={`salon-card cat-${salon.category}`}
              onClick={() =>
                navigate(`${base}/salon/${salon.id}${kind ? `?service=${kind}` : ''}`)
              }
            >
              <span className="salon-card-head">
                <strong>{salon.name}</strong>
                {salon.sample && (
                  <span className="sample-badge">{mode === 'demo' ? 'Démo' : 'Exemple'}</span>
                )}
              </span>
              <span className="tiny muted">
                {CATEGORY_SINGLE[salon.category]} · {salon.area}, {salon.city}
              </span>
              <span className="tiny muted">{hoursSummary(salon.hours)}</span>
              <span className={`status-pill ${status.tone}`} data-guide="status">
                {status.text}
              </span>
              {salon.capacityLeft !== null && salon.capacityLeft > 0 && (
                <span className="tiny muted">
                  Plus que {salon.capacityLeft} place{salon.capacityLeft > 1 ? 's' : ''} dans la file
                </span>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
