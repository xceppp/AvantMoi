import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { BackArrow } from '../../../components/BackArrow'
import {
  CATEGORY_SINGLE,
  KIND_LABEL,
  MODE_LABEL,
  STAFF_STATUS_LABEL,
  STAFF_STATUS_TONE,
  hoursSummary,
  telHref,
} from '../../../platform/client/labels'
import { usePlatform, usePlatformQuery } from '../../../platform/client/PlatformProvider'
import { useSalonTheme } from '../../../platform/client/salonTheme'
import { estimateWait, formatRange } from '../../../platform/estimate'
import type { PublicSalon } from '../../../platform/types'
import { StepHero, StepTrail } from '../../../components/StepTrail'
import { CLIENT_STEPS, useClientBase } from './paths'
import { PlaceBanner } from './PlaceBanner'

export function SalonPage() {
  const { salonId = '' } = useParams()
  const [search] = useSearchParams()
  const kind = search.get('service')
  const navigate = useNavigate()
  const base = useClientBase()
  const { mode } = usePlatform()
  const { data: salon, error } = usePlatformQuery<PublicSalon>('salon.get', { salonId })
  useSalonTheme(salon?.category)

  if (!salon) {
    return (
      <>
        <BackArrow onClick={() => navigate(base)} label="Retour aux salons" />
        <p className="lead">{error ? error.message : 'Chargement du salon…'}</p>
      </>
    )
  }

  const services = [...salon.services].sort(
    (a, b) => Number(b.kind === kind) - Number(a.kind === kind),
  )

  return (
    <div className="screen-enter step-slide">
      <BackArrow onClick={() => navigate(base)} label="Retour aux salons" />
      <StepTrail steps={CLIENT_STEPS} current={1} />
      <PlaceBanner />
      <p className="eyebrow">
        {CATEGORY_SINGLE[salon.category]} · {salon.area}, {salon.city}
      </p>
      <h1>{salon.name}</h1>
      <p className="lead">{salon.description}</p>
      {salon.sample && (
        <p className="tiny muted">
          {mode === 'demo'
            ? 'Salon de démonstration : données fictives.'
            : 'Salon d’exemple (fictif) pour tester la plateforme.'}
        </p>
      )}

      <div className="fact-list">
        <div className="fact">
          <span>Horaires</span>
          <strong>{salon.openNow ? hoursSummary(salon.hours) : 'Fermé en ce moment'}</strong>
        </div>
        <div className="fact">
          <span>Adresse</span>
          <strong>{salon.address}</strong>
        </div>
        {salon.capacityLeft !== null && (
          <div className="fact">
            <span>File</span>
            <strong>
              {salon.capacityLeft === 0
                ? 'Complète'
                : `${salon.capacityLeft} place${salon.capacityLeft > 1 ? 's' : ''} restante${salon.capacityLeft > 1 ? 's' : ''}`}
            </strong>
          </div>
        )}
      </div>

      <StepHero icon="scissors">
        <h2>Choisissez un service</h2>
        <p className="tiny muted">Touchez « Voir l’attente » pour passer à l’étape suivante.</p>
      </StepHero>
      <div className="service-list">
        {services.map((service) => {
          const appointmentOnly = service.mode === 'appointment'
          const estimate = estimateWait(
            salon,
            { serviceId: service.id, preference: 'first', staffId: null },
            Date.now(),
          )
          return (
            <article key={service.id} className="service-row">
              <div>
                <strong>{service.name}</strong>
                <span className="tiny muted">
                  {KIND_LABEL[service.kind]} · {service.priceMad} MAD · ~{service.durationMinutes} min
                </span>
                <span className="tiny muted">{MODE_LABEL[service.mode]}</span>
              </div>
              {appointmentOnly ? (
                <div className="service-row-action">
                  <span className="status-pill neutral">Sur rendez-vous</span>
                  {salon.phone && (
                    <a className="btn btn-ghost" href={telHref(salon.phone)}>
                      Appeler le salon
                    </a>
                  )}
                </div>
              ) : (
                <div className="service-row-action">
                  <span
                    className={`status-pill ${estimate.now ? 'ok' : estimate.available ? 'wait' : 'neutral'}`}
                  >
                    {salon.openNow ? formatRange(estimate) : 'Fermé'}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => navigate(`${base}/salon/${salon.id}/${service.id}`)}
                  >
                    Voir l’attente
                  </button>
                </div>
              )}
            </article>
          )
        })}
      </div>

      <h2>Équipe</h2>
      <div className="staff-chips">
        {salon.staff.map((member) => (
          <span key={member.id} className="staff-chip">
            {member.name}
            <span className={`status-pill ${STAFF_STATUS_TONE[member.status]}`}>
              {STAFF_STATUS_LABEL[member.status]}
            </span>
          </span>
        ))}
      </div>

      {salon.phone && (
        <a className="btn btn-ghost" href={telHref(salon.phone)}>
          Contacter le salon
        </a>
      )}
    </div>
  )
}
