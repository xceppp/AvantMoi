import type {
  DayHours,
  PublicSalon,
  PublicStaff,
  SalonCategory,
  ServiceKind,
  ServiceMode,
  StaffStatus,
  TicketSource,
} from '../types'

export const CATEGORY_LABEL: Record<SalonCategory, string> = {
  barbershop: 'Barbershops',
  women: 'Coiffure femme',
  mixed: 'Salons mixtes',
}

export const CATEGORY_SINGLE: Record<SalonCategory, string> = {
  barbershop: 'Barbershop',
  women: 'Coiffure femme',
  mixed: 'Salon mixte',
}

export const KIND_LABEL: Record<ServiceKind, string> = {
  coupe: 'Coupe',
  barbe: 'Barbe',
  brushing: 'Brushing',
  coloration: 'Coloration',
  soin: 'Soin',
}

/** Filtres proposés au client. */
export const KIND_FILTERS: ServiceKind[] = ['coupe', 'barbe', 'brushing', 'coloration']

export const MODE_LABEL: Record<ServiceMode, string> = {
  walkin: 'Sans rendez-vous',
  appointment: 'Sur rendez-vous',
  both: 'Sans rendez-vous ou sur rendez-vous',
}

export const STAFF_STATUS_LABEL: Record<StaffStatus, string> = {
  available: 'Disponible',
  serving: 'En service',
  off: 'En pause',
}

export const STAFF_STATUS_TONE: Record<StaffStatus, 'ok' | 'wait' | 'neutral'> = {
  available: 'ok',
  serving: 'wait',
  off: 'neutral',
}

export const SOURCE_LABEL: Record<TicketSource, string> = {
  online: 'En ligne',
  kiosk: 'Borne',
  staff: 'Ajouté par l’équipe',
}

export const DAY_LABEL = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']

export function formatClock(ts: number) {
  return new Intl.DateTimeFormat('fr-MA', { hour: '2-digit', minute: '2-digit' }).format(ts)
}

export function hoursSummary(hours: (DayHours | null)[]) {
  const today = hours[new Date().getDay()]
  if (!today) return 'Fermé aujourd’hui'
  return `Aujourd’hui ${today.open.replace(':', 'h')} – ${today.close.replace(':', 'h')}`
}

export function waitingCount(salon: PublicSalon) {
  return salon.queue.filter((t) => t.status === 'waiting').length
}

export function freeStaffFor(salon: PublicSalon, serviceId: string | null): PublicStaff[] {
  return salon.staff.filter(
    (s) =>
      s.status === 'available' &&
      (serviceId === null || s.serviceIds.includes(serviceId)) &&
      !salon.queue.some((t) => t.status === 'called' && t.assignedStaffId === s.id),
  )
}

export function telHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, '')}`
}
