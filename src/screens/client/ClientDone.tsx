import { CutFeedbackForm } from '../../components/CutFeedbackForm'
import { POINTS_PER_CUT } from '../../data/rewards'
import { findTicket, resolveFloor } from '../../logic/shops'
import { useApp } from '../../store/AppStore'
import { ShopBar } from './ShopBar'

export function ClientDone() {
  const { state, session, setClientStep, leaveShop, openClientProfile } =
    useApp()
  const ticket = findTicket(state, state.myTicketId)
  const shop = ticket ? resolveFloor(state, ticket.shopId) : null
  const earned =
    ticket?.status === 'completed'
      ? (ticket.pointsAwarded ?? POINTS_PER_CUT)
      : 0

  const barber =
    ticket?.assignedBarberId && shop
      ? shop.barbers.find((b) => b.id === ticket.assignedBarberId)
      : null

  const title =
    ticket?.status === 'cancelled'
      ? 'Place annulée'
      : ticket?.status === 'absent'
        ? 'Passage manqué'
        : 'Coupe terminée'

  const message =
    ticket?.status === 'cancelled'
      ? `Votre place${shop ? ` chez ${shop.name}` : ''} a été libérée. Vous pouvez choisir un autre salon.`
      : ticket?.status === 'absent'
        ? 'Le salon a noté votre absence. La file a continué sans vous.'
        : `Merci${shop ? ` · ${shop.name}` : ''}. +${earned} points sur votre profil — échangez-les contre un extra salon.`

  return (
    <>
      <ShopBar />
      <div className="done-hero">
        <h1>{title}</h1>
        <p className="lead">{message}</p>
        {earned > 0 && (
          <p className="points-chip" style={{ display: 'inline-block' }}>
            Solde : {session?.loyaltyPoints ?? 0} pts
          </p>
        )}
      </div>

      {ticket?.status === 'completed' && (
        <CutFeedbackForm
          ticketId={ticket.id}
          barberName={barber?.name ?? null}
        />
      )}

      <div className="footer-actions">
        <button type="button" className="btn" onClick={leaveShop}>
          Choisir un salon
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => openClientProfile('overview')}
        >
          Voir mon profil
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => setClientStep('home')}
        >
          Reprendre dans ce salon
        </button>
      </div>
    </>
  )
}
