import type {
  AppState,
  BarberProfile,
  Ticket,
  TicketPreference,
  WaitEstimate,
} from '../types'
import { estimateRemainingMinutes } from './time'

export function getService(state: AppState, serviceId: string) {
  return state.services.find((s) => s.id === serviceId) ?? state.services[0]
}

export function activeBarbers(barbers: BarberProfile[]): BarberProfile[] {
  return barbers.filter((b) => b.active && b.workStatus !== 'off')
}

export function waitingTickets(tickets: Ticket[]): Ticket[] {
  return tickets
    .filter((t) => t.status === 'waiting' || t.status === 'called')
    .sort((a, b) => a.createdAt - b.createdAt)
}

export function eligibleWaitingTickets(
  tickets: Ticket[],
  barberId: string,
): Ticket[] {
  return waitingTickets(tickets).filter((t) => {
    if (t.status === 'called' && t.assignedBarberId === barberId) return true
    if (t.status !== 'waiting') return false
    if (t.preference === 'first_available') return true
    return t.preferredBarberId === barberId
  })
}

export function nextEligibleTicket(
  tickets: Ticket[],
  barberId: string,
): Ticket | null {
  return (
    eligibleWaitingTickets(tickets, barberId).find(
      (t) => t.status === 'waiting',
    ) ?? null
  )
}

export function estimateWait(
  state: Pick<AppState, 'barbers' | 'tickets' | 'services'>,
  preference: TicketPreference,
  serviceId: string,
  preferredBarberId: string | null,
  excludeTicketId?: string | null,
): WaitEstimate {
  const service =
    state.services.find((s) => s.id === serviceId) ?? state.services[0]
  const avg = service.durationMinutes
  const working = activeBarbers(state.barbers)

  if (preference === 'usual') {
    const barber = working.find((b) => b.id === preferredBarberId)
    if (!barber) {
      return { minMinutes: 0, maxMinutes: 0, peopleAhead: 0, canComeNow: false }
    }
    return estimateForBarber(state, barber, excludeTicketId, avg)
  }

  const options = working.map((barber) =>
    estimateForBarber(state, barber, excludeTicketId, avg),
  )
  if (options.length === 0) {
    return { minMinutes: 0, maxMinutes: 0, peopleAhead: 0, canComeNow: false }
  }
  const best = options.reduce((a, b) =>
    a.canComeNow || a.minMinutes <= b.minMinutes ? a : b,
  )
  return best
}

function estimateForBarber(
  state: Pick<AppState, 'tickets' | 'services'>,
  barber: BarberProfile,
  excludeTicketId: string | null | undefined,
  avg: number,
): WaitEstimate {
  const ahead = eligibleWaitingTickets(state.tickets, barber.id).filter(
    (t) => t.id !== excludeTicketId && t.status === 'waiting',
  )

  if (barber.workStatus === 'available' && ahead.length === 0) {
    return { minMinutes: 0, maxMinutes: 0, peopleAhead: 0, canComeNow: true }
  }

  const remaining = estimateRemainingMinutes(barber)
  const queueMinutes = ahead.reduce((sum, t) => {
    const s =
      state.services.find((x) => x.id === t.serviceId) ?? state.services[0]
    return sum + s.durationMinutes
  }, 0)

  return rangeFromBase(remaining + queueMinutes, ahead.length, avg)
}

function rangeFromBase(
  base: number,
  peopleAhead: number,
  avgService: number,
): WaitEstimate {
  const minMinutes = Math.max(5, Math.round((base * 0.85) / 5) * 5)
  const maxMinutes = Math.max(
    minMinutes + 5,
    Math.round((base + avgService * 0.25) / 5) * 5,
  )
  return {
    minMinutes,
    maxMinutes,
    peopleAhead,
    canComeNow: false,
  }
}

export function formatWait(estimate: WaitEstimate): string {
  if (estimate.canComeNow) return 'Vous pouvez venir maintenant'
  if (estimate.minMinutes === estimate.maxMinutes) {
    return `${estimate.minMinutes} min estimées`
  }
  return `${estimate.minMinutes} à ${estimate.maxMinutes} min estimées`
}

export function formatUpdatedAt(timestamp: number): string {
  return new Intl.DateTimeFormat('fr-MA', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(timestamp)
}

export function peopleAheadForTicket(
  tickets: Ticket[],
  ticket: Ticket,
  barbers: BarberProfile[],
): number {
  if (ticket.status !== 'waiting') return 0

  if (ticket.preference === 'usual' && ticket.preferredBarberId) {
    return eligibleWaitingTickets(tickets, ticket.preferredBarberId).filter(
      (t) => t.status === 'waiting' && t.createdAt < ticket.createdAt,
    ).length
  }

  const counts = activeBarbers(barbers).map(
    (b) =>
      eligibleWaitingTickets(tickets, b.id).filter(
        (t) => t.status === 'waiting' && t.createdAt < ticket.createdAt,
      ).length,
  )
  return counts.length ? Math.min(...counts) : 0
}

export function describePreference(
  ticket: Ticket,
  barbers: BarberProfile[],
): string {
  if (ticket.preference === 'first_available') {
    return 'Premier coiffeur disponible'
  }
  const name =
    barbers.find((b) => b.id === ticket.preferredBarberId)?.name ?? 'Coiffeur'
  return `${name} · Coiffeur demandé`
}

export function touchEstimate(state: AppState): AppState {
  return { ...state, lastEstimateUpdatedAt: Date.now() }
}
