import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BackArrow } from '../../../components/BackArrow'
import { CutFeedbackForm } from '../../../components/CutFeedbackForm'
import { POINTS_PER_CUT } from '../../../data/rewards'
import { formatClock, telHref } from '../../../platform/client/labels'
import { usePlatform } from '../../../platform/client/PlatformProvider'
import { QrCode } from '../../../platform/client/QrCode'
import { useSalonTheme } from '../../../platform/client/salonTheme'
import { errorMessage } from '../../../platform/client/transport'
import { useMyPlaceCtx } from '../../../platform/client/useMyPlace'
import { estimateWait, formatPeople, formatRange } from '../../../platform/estimate'
import { qrPayload } from '../../../platform/ops'
import { StepHero, StepTrail, type StepIcon } from '../../../components/StepTrail'
import { GuideTour, type GuideStep } from '../../../components/GuideTour'
import { CLIENT_STEPS, useClientBase } from './paths'

function spacedCode(code: string) {
  return `${code.slice(0, 3)} ${code.slice(3)}`
}

export function MyPlace() {
  const navigate = useNavigate()
  const base = useClientBase()
  const { transport } = usePlatform()
  const my = useMyPlaceCtx()
  const [cancelling, setCancelling] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const { ticket, salon, query } = my
  useSalonTheme(salon?.category)

  if (!my.place) {
    return (
      <>
        <BackArrow onClick={() => navigate(base)} label="Retour aux salons" />
        <h1>Pas de place en cours</h1>
        <p className="lead">Choisissez un salon pour prendre une place.</p>
        <button type="button" className="btn" onClick={() => navigate(base)}>
          Voir les salons
        </button>
      </>
    )
  }

  if (!ticket || !salon) {
    return (
      <>
        <BackArrow onClick={() => navigate(base)} label="Retour aux salons" />
        <p className="lead">
          {query.error ? query.error.message : 'Chargement de votre place…'}
        </p>
        {query.error && (
          <button type="button" className="btn" onClick={() => void query.refresh()}>
            Réessayer
          </button>
        )}
      </>
    )
  }

  const service = salon.services.find((s) => s.id === ticket.serviceId)
  const staffId = ticket.assignedStaffId ?? ticket.preferredStaffId
  const staffName = salon.staff.find((s) => s.id === staffId)?.name ?? null
  const estimate = estimateWait(
    salon,
    {
      serviceId: ticket.serviceId,
      preference: ticket.preference,
      staffId: ticket.preferredStaffId,
      seq: ticket.seq,
    },
    Date.now(),
  )
  const waiting = ticket.status === 'waiting'
  const stale = Boolean(query.error)

  async function cancel() {
    if (!ticket || cancelling) return
    if (!window.confirm('Annuler votre place ? Vous perdrez votre tour.')) return
    setCancelling(true)
    setActionError(null)
    try {
      await transport.call('ticket.cancel', { ticketId: ticket.id, token: ticket.token })
      await query.refresh()
    } catch (err) {
      setActionError(errorMessage(err))
    } finally {
      setCancelling(false)
    }
  }

  function done() {
    my.forget()
    navigate(base)
  }

  let title = 'Votre place est gardée'
  let lead = ''
  if (waiting && !ticket.present) {
    title = 'Place réservée à distance'
    lead =
      'En arrivant au salon, scannez ce QR code sur la borne ou tapez le code. On ne vous appelle qu’après votre arrivée : votre rang est conservé.'
  } else if (waiting) {
    title = 'Vous êtes enregistré au salon'
    lead = 'Restez à proximité, vous serez appelé à votre tour.'
  } else if (ticket.status === 'called') {
    title = 'C’est votre tour'
    lead = staffName ? `${staffName} vous attend.` : 'Présentez-vous maintenant.'
  } else if (ticket.status === 'in_service') {
    title = 'Service en cours'
    lead = staffName ? `Vous êtes avec ${staffName}.` : 'Votre service a commencé.'
  } else if (ticket.status === 'completed') {
    title = 'Merci pour votre visite'
    lead =
      ticket.source === 'online'
        ? `+${POINTS_PER_CUT} points de fidélité ajoutés à votre compte.`
        : 'Passage terminé.'
  } else if (ticket.status === 'cancelled') {
    title = 'Place annulée'
    lead = 'Cette place n’est plus dans la file.'
  } else if (ticket.status === 'expired') {
    title = 'Place expirée'
    lead = 'Vous n’êtes pas arrivé à temps. Vous pouvez reprendre une place.'
  } else if (ticket.status === 'absent') {
    title = 'Appelé en votre absence'
    lead = 'Vous n’étiez pas là à l’appel. Reprenez une place si besoin.'
  }

  const live = waiting || ticket.status === 'called' || ticket.status === 'in_service'
  const trailAt = ticket.status === 'completed' ? CLIENT_STEPS.length : waiting && !ticket.present ? 3 : 4
  const heroIcon: StepIcon =
    ticket.status === 'completed'
      ? 'check'
      : ticket.status === 'called' || ticket.status === 'in_service'
        ? 'scissors'
        : waiting && !ticket.present
          ? 'ticket'
          : 'clock'

  return (
    <div className="screen-enter step-slide">
      <BackArrow onClick={() => navigate(base)} label="Retour aux salons" />
      {(live || ticket.status === 'completed') && (
        <StepTrail steps={CLIENT_STEPS} current={trailAt} />
      )}
      <StepHero icon={heroIcon}>
        <p className="eyebrow">
          {salon.name} · {service?.name ?? 'Service'}
        </p>
        <h1>{title}</h1>
      </StepHero>
      {lead && <p className="lead">{lead}</p>}

      {waiting && ticket.notifiedAt && (
        <div className="alert-banner soon" role="alert">
          <div>
            <strong>Votre tour approche</strong>
            <div className="tiny">
              {ticket.present
                ? 'Restez près du fauteuil.'
                : 'Rendez-vous au salon et validez votre arrivée à la borne.'}
            </div>
          </div>
        </div>
      )}

      <div className="place-card" data-guide="place-card">
        <div className="place-ref">
          <span className="tiny">Ticket</span>
          <strong>{ticket.ref}</strong>
        </div>
        {waiting && (
          <div className="place-wait">
            <strong>{formatRange(estimate)}</strong>
            <span>{formatPeople(estimate.peopleAhead)}</span>
            {estimate.remoteAhead > 0 && (
              <span className="tiny">
                dont {estimate.remoteAhead} pas encore arrivé{estimate.remoteAhead > 1 ? 's' : ''}
              </span>
            )}
          </div>
        )}
        <div className="place-status">
          <span className={`status-pill ${ticket.present ? 'ok' : 'wait'} on-dark`}>
            {ticket.present ? 'Arrivé au salon' : 'À distance'}
          </span>
          <span className="tiny">
            {ticket.preference === 'first'
              ? 'Premier disponible'
              : `Avec ${staffName ?? 'votre coiffeur'}`}
          </span>
        </div>
      </div>

      {(waiting || ticket.status === 'called') && (
        <div className="checkin-box" data-guide="checkin">
          {!ticket.present ? (
            <>
              <QrCode value={qrPayload(ticket.salonId, ticket.checkInCode)} size={168} />
              <div>
                <span className="tiny muted">Code privé d’arrivée</span>
                <strong className="checkin-code">{spacedCode(ticket.checkInCode)}</strong>
                <span className="tiny muted">Ne le partagez pas. Il sert uniquement à la borne.</span>
              </div>
            </>
          ) : (
            <span className="tiny muted">Arrivée validée. Code : {spacedCode(ticket.checkInCode)}</span>
          )}
        </div>
      )}

      <p className="tiny muted">
        {query.updatedAt ? `Mis à jour à ${formatClock(query.updatedAt)}` : ''}
        {stale ? ' · Hors ligne, nouvel essai automatique…' : ''}
      </p>

      {ticket.status === 'completed' && (
        <CutFeedbackForm
          ticketId={ticket.id}
          barberName={staffName}
          already={ticket.feedbackGiven}
          submit={async (kind, comment) => {
            try {
              await transport.call('ticket.feedback', {
                ticketId: ticket.id,
                token: ticket.token,
                kind,
                comment,
              })
              return { ok: true }
            } catch (err) {
              return { ok: false, error: errorMessage(err) }
            }
          }}
        />
      )}

      {actionError && <p className="form-error">{actionError}</p>}

      {(waiting || ticket.status === 'called') && (
        <button type="button" className="btn-ghost" onClick={cancel} disabled={cancelling}>
          {cancelling ? 'Annulation…' : 'Annuler ma place'}
        </button>
      )}
      {(ticket.status === 'completed' ||
        ticket.status === 'cancelled' ||
        ticket.status === 'expired' ||
        ticket.status === 'absent') && (
        <button type="button" className="btn" onClick={done}>
          Retour aux salons
        </button>
      )}
      {salon.phone && (
        <a className="btn btn-ghost" href={telHref(salon.phone)}>
          Appeler le salon
        </a>
      )}
      {waiting && !ticket.present && <GuideTour id="place" steps={PLACE_GUIDE} />}
    </div>
  )
}

const PLACE_GUIDE: GuideStep[] = [
  {
    target: '[data-guide="place-card"]',
    title: 'Votre ticket',
    text: 'Votre numéro, l’attente estimée et le nombre de personnes devant vous. Tout se met à jour tout seul.',
  },
  {
    target: '[data-guide="checkin"]',
    title: 'Au salon : ce code',
    text: 'En arrivant, scannez ce QR ou tapez ce code sur la borne. Votre arrivée est validée et vous gardez votre rang.',
  },
]
