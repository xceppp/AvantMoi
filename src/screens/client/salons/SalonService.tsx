import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BackArrow } from '../../../components/BackArrow'
import {
  STAFF_STATUS_LABEL,
  STAFF_STATUS_TONE,
  formatClock,
  telHref,
} from '../../../platform/client/labels'
import {
  newIdemKey,
  usePlatform,
  usePlatformQuery,
} from '../../../platform/client/PlatformProvider'
import { useSalonTheme } from '../../../platform/client/salonTheme'
import { PlatformClientError, errorMessage } from '../../../platform/client/transport'
import { isClosed, useMyPlaceCtx } from '../../../platform/client/useMyPlace'
import { estimateWait, formatPeople, formatRange } from '../../../platform/estimate'
import type { OwnerTicket, PublicSalon, TicketPreference } from '../../../platform/types'
import { useApp } from '../../../store/AppStore'
import { StepHero, StepTrail } from '../../../components/StepTrail'
import { GuideTour, type GuideStep } from '../../../components/GuideTour'
import { CLIENT_STEPS, useClientBase } from './paths'
import { PlaceBanner } from './PlaceBanner'

export function SalonService() {
  const { salonId = '', serviceId = '' } = useParams()
  const navigate = useNavigate()
  const base = useClientBase()
  const { session } = useApp()
  const { transport } = usePlatform()
  const my = useMyPlaceCtx()
  const { data: salon, error, updatedAt } = usePlatformQuery<PublicSalon>('salon.get', {
    salonId,
  })
  useSalonTheme(salon?.category)
  const [preference, setPreference] = useState<TicketPreference>('first')
  const [staffId, setStaffId] = useState<string | null>(null)
  const [idemKey, setIdemKey] = useState(newIdemKey)
  const [pending, setPending] = useState(false)
  const [submitError, setSubmitError] = useState<PlatformClientError | null>(null)

  const service = salon?.services.find((s) => s.id === serviceId) ?? null
  const qualified = useMemo(
    () => (salon && service ? salon.staff.filter((s) => s.serviceIds.includes(service.id)) : []),
    [salon, service],
  )
  const selectable = qualified.filter((s) => s.status !== 'off')
  const chosenStaff =
    selectable.find((s) => s.id === staffId) ?? selectable[0] ?? null

  if (!salon || !service) {
    return (
      <>
        <BackArrow onClick={() => navigate(`${base}/salon/${salonId}`)} label="Retour au salon" />
        <p className="lead">
          {error ? error.message : salon ? 'Ce service n’est plus proposé.' : 'Chargement…'}
        </p>
      </>
    )
  }

  const now = Date.now()
  const first = estimateWait(salon, { serviceId, preference: 'first', staffId: null }, now)
  const mine = chosenStaff
    ? estimateWait(salon, { serviceId, preference: 'staff', staffId: chosenStaff.id }, now)
    : null
  const chosen = preference === 'first' ? first : mine
  const openPlace = my.ticket && !isClosed(my.ticket.status) ? my.ticket : null
  const full = salon.capacityLeft === 0
  const blocked =
    !salon.openNow ||
    full ||
    Boolean(openPlace) ||
    !chosen?.available ||
    service.mode === 'appointment'

  async function confirm() {
    if (pending || blocked || !session || !service || !salon) return
    setPending(true)
    setSubmitError(null)
    try {
      const ticket = await transport.call<OwnerTicket>('ticket.create', {
        salonId: salon.id,
        serviceId: service.id,
        preference,
        staffId: preference === 'staff' ? chosenStaff?.id : null,
        name: session.name,
        phone: session.phone,
        clientRef: session.id,
        idemKey,
      })
      my.remember(ticket)
      setIdemKey(newIdemKey())
      navigate(`${base}/place`)
    } catch (err) {
      setSubmitError(
        err instanceof PlatformClientError
          ? err
          : new PlatformClientError('server', errorMessage(err)),
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="screen-enter step-slide">
      <BackArrow onClick={() => navigate(`${base}/salon/${salon.id}`)} label="Changer de service" />
      <StepTrail steps={CLIENT_STEPS} current={2} />
      <PlaceBanner />
      <StepHero icon="clock">
        <p className="eyebrow">{salon.name}</p>
        <h1>{service.name}</h1>
      </StepHero>
      <p className="lead">
        {service.priceMad} MAD · environ {service.durationMinutes} min. Choisissez avec qui,
        puis prenez votre place.
      </p>

      <div className="stack">
        <span className="tiny muted">Qui fait ce service</span>
        <div className="staff-chips">
          {qualified.map((member) => (
            <span key={member.id} className="staff-chip">
              {member.name}
              <span className={`status-pill ${STAFF_STATUS_TONE[member.status]}`}>
                {STAFF_STATUS_LABEL[member.status]}
              </span>
            </span>
          ))}
          {qualified.length === 0 && (
            <span className="tiny muted">Personne ne fait ce service pour le moment.</span>
          )}
        </div>
      </div>

      <div className="card-grid cols-2" data-guide="preference">
        <button
          type="button"
          role="radio"
          aria-checked={preference === 'first'}
          className={`wait-choice selectable ${preference === 'first' ? 'selected' : ''}`}
          onClick={() => setPreference('first')}
        >
          <span className="eyebrow">Premier disponible</span>
          <span className={`wait-value ${first.now ? 'now' : ''}`}>{formatRange(first)}</span>
          <span className="meta">
            {first.available ? formatPeople(first.peopleAhead) : 'Personne n’est disponible.'}
            {first.remoteAhead > 0 ? ` (dont ${first.remoteAhead} pas encore arrivé${first.remoteAhead > 1 ? 's' : ''})` : ''}
          </span>
        </button>

        <div
          role="radio"
          tabIndex={0}
          aria-checked={preference === 'staff'}
          className={`wait-choice selectable ${preference === 'staff' ? 'selected' : ''}`}
          onClick={() => selectable.length > 0 && setPreference('staff')}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && selectable.length > 0) setPreference('staff')
          }}
        >
          <span className="eyebrow">Mon coiffeur</span>
          {selectable.length > 0 ? (
            <>
              <span className="chip-row">
                {selectable.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    className={`chip chip-small ${chosenStaff?.id === member.id ? 'active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      setStaffId(member.id)
                      setPreference('staff')
                    }}
                  >
                    {member.name}
                  </button>
                ))}
              </span>
              {mine && (
                <>
                  <span className={`wait-value ${mine.now ? 'now' : ''}`}>{formatRange(mine)}</span>
                  <span className="meta">
                    {formatPeople(mine.peopleAhead)} pour {chosenStaff?.name}
                    {mine.remoteAhead > 0 ? ` (dont ${mine.remoteAhead} pas encore arrivé${mine.remoteAhead > 1 ? 's' : ''})` : ''}
                  </span>
                </>
              )}
            </>
          ) : (
            <span className="meta">Aucun membre disponible pour ce service.</span>
          )}
        </div>
      </div>

      <p className="tiny muted">
        {updatedAt ? `Mis à jour à ${formatClock(updatedAt)}` : 'Mise à jour…'}
        {error ? ` · ${error.message}` : ''}
        {salon.capacityLeft !== null && salon.capacityLeft > 0
          ? ` · ${salon.capacityLeft} place${salon.capacityLeft > 1 ? 's' : ''} restante${salon.capacityLeft > 1 ? 's' : ''} dans la file`
          : ''}
      </p>

      {openPlace ? (
        <button type="button" className="open-ticket-card" onClick={() => navigate(`${base}/place`)}>
          <span>Vous avez déjà la place {openPlace.ref}</span>
          <strong>Voir ma place</strong>
        </button>
      ) : !salon.openNow ? (
        <p className="form-error">Le salon est fermé en ce moment.</p>
      ) : full ? (
        <p className="form-error">La file est complète pour le moment.</p>
      ) : null}

      {submitError && (
        <div className="form-error" role="alert">
          {submitError.offline
            ? 'Votre place n’est pas encore confirmée : la connexion a échoué. Réessayez, vous ne serez pas inscrit deux fois.'
            : submitError.message}
        </div>
      )}

      <button
        type="button"
        className="btn btn-big"
        data-guide="take-place"
        disabled={blocked || pending}
        onClick={confirm}
      >
        {pending
          ? 'Confirmation…'
          : submitError?.offline
            ? 'Réessayer'
            : 'Prendre une place'}
      </button>
      <p className="tiny muted">
        Votre place est confirmée seulement quand le salon l’a enregistrée. En arrivant, validez
        votre arrivée à la borne avec le code qui s’affichera.
      </p>
      {salon.phone && (
        <a className="btn btn-ghost" href={telHref(salon.phone)}>
          Appeler le salon
        </a>
      )}
      <GuideTour id="service" steps={SERVICE_GUIDE} />
    </div>
  )
}

const SERVICE_GUIDE: GuideStep[] = [
  {
    target: '[data-guide="preference"]',
    title: 'Avec qui ?',
    text: '« Premier disponible » pour passer au plus vite, ou « Mon coiffeur » pour choisir une personne. L’attente estimée s’affiche sur chaque carte.',
  },
  {
    target: '[data-guide="take-place"]',
    title: 'Prenez votre place',
    text: 'Un toucher et vous êtes dans la file. Vous recevez un numéro et un code d’arrivée.',
  },
]
