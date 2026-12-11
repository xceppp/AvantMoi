import { useNavigate } from 'react-router-dom'
import { isClosed, useMyPlaceCtx } from '../../../platform/client/useMyPlace'
import { useClientBase } from './paths'

/** Rappel de la place en cours, en haut des écrans client. */
export function PlaceBanner() {
  const my = useMyPlaceCtx()
  const navigate = useNavigate()
  const base = useClientBase()
  if (!my.place || !my.ticket || !my.salon) return null
  const closed = isClosed(my.ticket.status)
  return (
    <button
      type="button"
      className={`open-ticket-card ${my.ticket.status === 'called' ? 'pulse-soft' : ''}`}
      onClick={() => navigate(`${base}/place`)}
    >
      <span>
        {closed ? 'Passage terminé' : `Place ${my.ticket.ref}`} · {my.salon.name}
      </span>
      <strong>{my.ticket.status === 'called' ? 'C’est votre tour' : 'Voir ma place'}</strong>
    </button>
  )
}
