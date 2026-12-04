import type { BarberProfile } from '../types'

/** Minutes restantes réelles pour un coiffeur en service. */
export function liveRemainingMinutes(
  barber: BarberProfile,
  now = Date.now(),
): number {
  if (barber.workStatus !== 'serving') return 0
  if (barber.serviceStartedAt != null && barber.serviceDurationMinutes != null) {
    const elapsedMin = (now - barber.serviceStartedAt) / 60_000
    return Math.max(0, Math.ceil(barber.serviceDurationMinutes - elapsedMin))
  }
  return Math.max(0, barber.remainingMinutes)
}

/** Pour les estimations de file : temps restant du client en cours. */
export function estimateRemainingMinutes(
  barber: BarberProfile,
  now = Date.now(),
): number {
  if (barber.workStatus !== 'serving') return 0
  return liveRemainingMinutes(barber, now)
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}
