import { createContext, useCallback, useContext, useEffect } from 'react'
import { POINTS_PER_CUT } from '../../data/rewards'
import { useApp } from '../../store/AppStore'
import type { OwnerTicket, PublicSalon, TicketStatus } from '../types'
import { usePlatformQuery, useStoredValue } from './PlatformProvider'

export interface StoredPlace {
  ticketId: string
  token: string
  salonId: string
}

export interface Visit {
  ticketId: string
  token: string
  salonId: string
  salonName: string
  serviceName: string
  staffName: string | null
  status: TicketStatus
  at: number
  points: number
}

const CLOSED: TicketStatus[] = ['completed', 'cancelled', 'absent', 'expired']

export function isClosed(status: TicketStatus) {
  return CLOSED.includes(status)
}

export function useVisits() {
  const { session } = useApp()
  return useStoredValue<Visit[]>(session ? `visits:${session.id}` : null)
}

/** La place en cours du client connecté, lue sur le serveur. */
export function useMyPlace() {
  const { session, addLoyaltyPoints } = useApp()
  const [place, setPlace] = useStoredValue<StoredPlace>(
    session ? `my-place:${session.id}` : null,
  )
  const [visits, setVisits] = useVisits()
  const query = usePlatformQuery<{ ticket: OwnerTicket; salon: PublicSalon }>(
    'ticket.get',
    place ? { ticketId: place.ticketId, token: place.token } : null,
  )

  const ticket = query.data?.ticket ?? null
  const salon = query.data?.salon ?? null

  useEffect(() => {
    if (
      place &&
      query.error &&
      (query.error.code === 'ticket_unknown' || query.error.code === 'forbidden')
    ) {
      setPlace(null)
    }
  }, [place, query.error, setPlace])

  useEffect(() => {
    if (!ticket || !salon || !isClosed(ticket.status)) return
    const list = visits ?? []
    if (list.some((v) => v.ticketId === ticket.id)) return
    const points =
      ticket.status === 'completed' && ticket.source === 'online' ? POINTS_PER_CUT : 0
    const staffId = ticket.assignedStaffId ?? ticket.preferredStaffId
    setVisits([
      {
        ticketId: ticket.id,
        token: ticket.token,
        salonId: salon.id,
        salonName: salon.name,
        serviceName: salon.services.find((s) => s.id === ticket.serviceId)?.name ?? 'Service',
        staffName: salon.staff.find((s) => s.id === staffId)?.name ?? null,
        status: ticket.status,
        at: Date.now(),
        points,
      },
      ...list,
    ])
    if (points > 0) addLoyaltyPoints(points)
  }, [addLoyaltyPoints, salon, setVisits, ticket, visits])

  const remember = useCallback(
    (t: OwnerTicket) => setPlace({ ticketId: t.id, token: t.token, salonId: t.salonId }),
    [setPlace],
  )
  const forget = useCallback(() => setPlace(null), [setPlace])

  return { place, ticket, salon, query, remember, forget }
}

export type MyPlace = ReturnType<typeof useMyPlace>

export const MyPlaceContext = createContext<MyPlace | null>(null)

/** À utiliser sous ClientApp : une seule lecture de la place pour tout l’espace client. */
export function useMyPlaceCtx(): MyPlace {
  const ctx = useContext(MyPlaceContext)
  if (!ctx) throw new Error('MyPlaceContext manquant')
  return ctx
}
