import { findTicket, resolveFloor } from '../../logic/shops'
import { useApp } from '../../store/AppStore'
import { ShopBar } from './ShopBar'

export function ClientDone() {
  const { state, setClientStep, leaveShop } = useApp()
  const ticket = findTicket(state, state.myTicketId)
  const shop = ticket ? resolveFloor(state, ticket.shopId) : null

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
        : `Merci${shop ? ` · ${shop.name}` : ''}. Ce passage est enregistré dans vos coupes passées.`

  return (
    <>
      <ShopBar />
      <div className="done-hero">
        <h1>{title}</h1>
        <p className="lead">{message}</p>
      </div>
      <div className="footer-actions">
        <button type="button" className="btn" onClick={leaveShop}>
          Choisir un salon
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setClientStep('home')}
        >
          Reprendre dans ce salon
        </button>
      </div>
    </>
  )
}
