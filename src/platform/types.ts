export type SalonCategory = 'barbershop' | 'women' | 'mixed'
export type ServiceKind = 'coupe' | 'barbe' | 'brushing' | 'coloration' | 'soin'
/** walkin: file d’attente · appointment: sur rendez-vous uniquement · both: les deux */
export type ServiceMode = 'walkin' | 'appointment' | 'both'
export type StaffStatus = 'available' | 'serving' | 'off'
export type TicketStatus =
  | 'waiting'
  | 'called'
  | 'in_service'
  | 'completed'
  | 'absent'
  | 'cancelled'
  | 'expired'
export type TicketSource = 'online' | 'kiosk' | 'staff'
export type TicketPreference = 'first' | 'staff'
export type FeedbackKind = 'good' | 'bad' | 'reclamation'

export interface DayHours {
  open: string
  close: string
}

export interface PlatformService {
  id: string
  name: string
  kind: ServiceKind
  priceMad: number
  durationMinutes: number
  mode: ServiceMode
  active: boolean
}

export interface StaffMember {
  id: string
  name: string
  phone: string
  serviceIds: string[]
  status: StaffStatus
  currentTicketId: string | null
  serviceStartedAt: number | null
  serviceDurationMinutes: number | null
  active: boolean
}

export interface Manager {
  id: string
  name: string
  phone: string
}

export interface Salon {
  id: string
  name: string
  category: SalonCategory
  city: string
  area: string
  address: string
  phone: string
  description: string
  /** index 0 = dimanche … 6 = samedi ; null = fermé ce jour-là */
  hours: (DayHours | null)[]
  queueCapacity: number | null
  ticketExpiryMinutes: number | null
  kioskKey: string
  refPrefix: string
  nextSeq: number
  refDay: string
  nextRef: number
  /** Données fictives : salon d’exemple ou démonstration. */
  sample: boolean
  services: PlatformService[]
  staff: StaffMember[]
  managers: Manager[]
}

export interface Ticket {
  id: string
  salonId: string
  seq: number
  ref: string
  name: string
  phone: string | null
  serviceId: string
  preference: TicketPreference
  preferredStaffId: string | null
  assignedStaffId: string | null
  status: TicketStatus
  source: TicketSource
  present: boolean
  presentAt: number | null
  createdAt: number
  calledAt: number | null
  startedAt: number | null
  endedAt: number | null
  notifiedAt: number | null
  checkInCode: string
  ownerToken: string
  clientRef: string | null
}

export interface Feedback {
  id: string
  salonId: string
  ticketId: string
  staffId: string | null
  staffName: string | null
  label: string
  kind: FeedbackKind
  comment: string
  createdAt: number
}

export interface StaffSession {
  token: string
  role: 'staff' | 'manager'
  salonId: string
  personId: string
  expiresAt: number
}

export interface IdemEntry {
  at: number
  result: unknown
}

export interface PlatformState {
  schema: 1
  salons: Salon[]
  tickets: Ticket[]
  feedbacks: Feedback[]
  sessions: StaffSession[]
  idem: Record<string, IdemEntry>
  /** Les onglets lisibles de la Google Sheet ont reçu une copie complète. */
  sheetFilled?: boolean
  /** Horodatage de la dernière écriture, toujours croissant (lire ses propres écritures). */
  updatedAt?: number
}

/* ---------- Vues envoyées aux écrans ---------- */

export interface PublicStaff {
  id: string
  name: string
  status: StaffStatus
  serviceIds: string[]
  serviceStartedAt: number | null
  serviceDurationMinutes: number | null
}

/** Ticket vu par le public : jamais de nom, de téléphone ni de code. */
export interface PublicTicket {
  ref: string
  seq: number
  serviceId: string
  preference: TicketPreference
  preferredStaffId: string | null
  assignedStaffId: string | null
  status: 'waiting' | 'called' | 'in_service'
  present: boolean
  /** Borne seulement : prénom + initiale (« Amal I. »). */
  alias?: string
}

export interface PublicSalon {
  id: string
  name: string
  category: SalonCategory
  city: string
  area: string
  address: string
  phone: string
  description: string
  hours: (DayHours | null)[]
  openNow: boolean
  sample: boolean
  queueCapacity: number | null
  capacityLeft: number | null
  services: PlatformService[]
  staff: PublicStaff[]
  queue: PublicTicket[]
  serverTime: number
}

export interface StaffTicket extends PublicTicket {
  id: string
  name: string
  source: TicketSource
  presentAt: number | null
  createdAt: number
  notifiedAt: number | null
}

export interface StaffView {
  salon: PublicSalon
  me: { id: string; name: string; role: 'staff' | 'manager' }
  tickets: StaffTicket[]
}

export interface ManagerView extends StaffView {
  settings: {
    category: SalonCategory
    phone: string
    hours: (DayHours | null)[]
    queueCapacity: number | null
    ticketExpiryMinutes: number | null
    kioskKey: string
  }
  staffFull: StaffMember[]
  servicesAll: PlatformService[]
  feedbacks: Feedback[]
  recent: StaffTicket[]
}

export interface OwnerTicket {
  id: string
  ref: string
  seq: number
  salonId: string
  name: string
  serviceId: string
  preference: TicketPreference
  preferredStaffId: string | null
  assignedStaffId: string | null
  status: TicketStatus
  source: TicketSource
  present: boolean
  createdAt: number
  notifiedAt: number | null
  checkInCode: string
  token: string
  feedbackGiven: boolean
}

/** Raccourcis de test (désactivés par AVANTMOI_TEST_ACCESS=off). */
export interface TestAccess {
  enabled: boolean
  salons?: {
    id: string
    name: string
    category: SalonCategory
    kioskKey: string
    managers: { name: string; phone: string }[]
    staff: { name: string; phone: string }[]
    pendingCheckins: { ref: string; name: string; code: string }[]
  }[]
}

export interface WaitEstimate {
  available: boolean
  now: boolean
  minMinutes: number
  maxMinutes: number
  peopleAhead: number
  remoteAhead: number
}
