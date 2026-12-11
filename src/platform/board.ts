import { estimateWait, type QueueShape } from './estimate.js'
import type { PublicTicket } from './types.js'

/**
 * Ordre de la file tel qu’affiché (borne, Sheet) : au fauteuil, puis les
 * présents dans l’ordre d’appel, puis les réservés en ligne pas encore arrivés.
 */
export function boardOrder(queue: PublicTicket[]) {
  const bySeq = (a: PublicTicket, b: PublicTicket) => a.seq - b.seq
  return {
    chair: queue
      .filter((t) => t.status === 'called' || t.status === 'in_service')
      .sort((a, b) => (a.status === b.status ? a.seq - b.seq : a.status === 'called' ? -1 : 1)),
    ranked: queue.filter((t) => t.status === 'waiting' && t.present).sort(bySeq),
    onTheWay: queue.filter((t) => t.status === 'waiting' && !t.present).sort(bySeq),
  }
}

/** Attente estimée d’un ticket de la file, en texte court. */
export function ticketEta(shape: QueueShape, t: PublicTicket, now: number) {
  const e = estimateWait(
    shape,
    { serviceId: t.serviceId, preference: t.preference, staffId: t.preferredStaffId, seq: t.seq },
    now,
  )
  if (!e.available) return '—'
  return e.now ? 'Maintenant' : `~${e.minMinutes} min`
}
