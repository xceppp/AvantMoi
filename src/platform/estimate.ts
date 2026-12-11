import type {
  PlatformService,
  PublicStaff,
  PublicTicket,
  TicketPreference,
  WaitEstimate,
} from './types.js'

export interface QueueShape {
  services: PlatformService[]
  staff: PublicStaff[]
  queue: PublicTicket[]
}

export interface EstimateQuery {
  serviceId: string
  preference: TicketPreference
  staffId: string | null
  /** Ordre du ticket existant ; absent pour une nouvelle place. */
  seq?: number
}

const DEFAULT_DURATION = 30

function duration(shape: QueueShape, serviceId: string) {
  return (
    shape.services.find((s) => s.id === serviceId)?.durationMinutes ??
    DEFAULT_DURATION
  )
}

export function staffCanServe(
  staff: Pick<PublicStaff, 'id' | 'status' | 'serviceIds'>,
  ticket: Pick<PublicTicket, 'serviceId' | 'preference' | 'preferredStaffId'>,
) {
  if (staff.status === 'off') return false
  if (!staff.serviceIds.includes(ticket.serviceId)) return false
  return ticket.preference === 'first' || ticket.preferredStaffId === staff.id
}

export function qualifiedStaff(shape: QueueShape, serviceId: string) {
  return shape.staff.filter((s) => s.serviceIds.includes(serviceId))
}

function remainingMinutes(staff: PublicStaff, now: number) {
  if (staff.status !== 'serving' || !staff.serviceStartedAt) return 0
  const total = (staff.serviceDurationMinutes ?? DEFAULT_DURATION) * 60_000
  const left = staff.serviceStartedAt + total - now
  return Math.max(2, Math.ceil(left / 60_000))
}

function round5(value: number) {
  return Math.round(value / 5) * 5
}

/**
 * Projection : chaque ticket en attente (présent ou à distance) part chez le
 * membre qualifié qui se libère le plus tôt, dans l’ordre de la file.
 */
export function estimateWait(
  shape: QueueShape,
  query: EstimateQuery,
  now: number,
): WaitEstimate {
  const mine = {
    serviceId: query.serviceId,
    preference: query.preference,
    preferredStaffId: query.preference === 'staff' ? query.staffId : null,
  }
  const myStaff = shape.staff.filter((s) => staffCanServe(s, mine))
  if (myStaff.length === 0) {
    return {
      available: false,
      now: false,
      minMinutes: 0,
      maxMinutes: 0,
      peopleAhead: 0,
      remoteAhead: 0,
    }
  }

  const freeAt = new Map<string, number>()
  for (const s of shape.staff) {
    if (s.status !== 'off') freeAt.set(s.id, remainingMinutes(s, now))
  }
  for (const t of shape.queue) {
    if (t.status === 'called' && t.assignedStaffId && freeAt.has(t.assignedStaffId)) {
      freeAt.set(
        t.assignedStaffId,
        freeAt.get(t.assignedStaffId)! + duration(shape, t.serviceId),
      )
    }
  }

  const myIds = new Set(myStaff.map((s) => s.id))
  let peopleAhead = 0
  let remoteAhead = 0
  const ahead = shape.queue
    .filter(
      (t) =>
        t.status === 'waiting' && (query.seq === undefined || t.seq < query.seq),
    )
    .sort((a, b) => a.seq - b.seq)

  for (const t of ahead) {
    const able = shape.staff.filter((s) => staffCanServe(s, t))
    if (able.length === 0) continue
    if (able.some((s) => myIds.has(s.id))) {
      peopleAhead += 1
      if (!t.present) remoteAhead += 1
    }
    let best = able[0]
    for (const s of able) {
      if ((freeAt.get(s.id) ?? 0) < (freeAt.get(best.id) ?? 0)) best = s
    }
    freeAt.set(best.id, (freeAt.get(best.id) ?? 0) + duration(shape, t.serviceId))
  }

  const start = Math.min(...myStaff.map((s) => freeAt.get(s.id) ?? 0))
  if (start <= 0) {
    return {
      available: true,
      now: true,
      minMinutes: 0,
      maxMinutes: 0,
      peopleAhead,
      remoteAhead,
    }
  }
  const avg = duration(shape, query.serviceId)
  const minMinutes = Math.max(5, round5(start * 0.85))
  const maxMinutes = Math.max(minMinutes + 5, round5(start + avg * 0.25))
  return {
    available: true,
    now: false,
    minMinutes,
    maxMinutes,
    peopleAhead,
    remoteAhead,
  }
}

export function formatRange(e: WaitEstimate): string {
  if (!e.available) return 'Indisponible'
  if (e.now) return 'Disponible maintenant'
  return `${e.minMinutes} à ${e.maxMinutes} min`
}

export function formatPeople(n: number): string {
  if (n === 0) return 'Personne devant vous'
  return `${n} personne${n > 1 ? 's' : ''} devant vous`
}
