export type UserRole = 'client' | 'admin' | 'barber'

export type BarberWorkStatus = 'available' | 'serving' | 'off'
export type TicketPreference = 'usual' | 'first_available'
export type TicketStatus =
  | 'waiting'
  | 'called'
  | 'in_service'
  | 'completed'
  | 'cancelled'
  | 'absent'
export type TicketSource = 'app' | 'walkin'
export type ClientStep =
  | 'discover'
  | 'home'
  | 'service'
  | 'compare'
  | 'ticket'
  | 'done'
  | 'history'

export type ShopBrowse = 'nearby' | 'favorites' | 'empty'

export interface UserAccount {
  id: string
  phone: string
  name: string
  role: UserRole
  /** Lié au profil coiffeur si role === 'barber' */
  barberId: string | null
  active: boolean
  createdAt: number
}

export interface BarberProfile {
  id: string
  name: string
  phone: string
  accountId: string
  workStatus: BarberWorkStatus
  /** Valeur de référence au démarrage / seed ; le reste vivant se calcule avec serviceStartedAt */
  remainingMinutes: number
  /** Début réel du service en cours (ms) */
  serviceStartedAt: number | null
  /** Durée prévue du service en cours (min) */
  serviceDurationMinutes: number | null
  currentTicketId: string | null
  active: boolean
}

export interface Service {
  id: string
  name: string
  durationMinutes: number
}

export interface Ticket {
  id: string
  label: string
  phone: string | null
  serviceId: string
  preference: TicketPreference
  preferredBarberId: string | null
  assignedBarberId: string | null
  status: TicketStatus
  source: TicketSource
  createdAt: number
  clientAccountId: string | null
  /** Le coiffeur a prévenu ~10 min avant */
  comingSoonNotifiedAt: number | null
  /** Ancre du compte à rebours (ms) — recalculée quand l’estimation change */
  estimateAnchorAt: number | null
  /** Borne haute d’attente (min) au moment de l’ancre */
  estimateMaxMinutes: number | null
  /** Fin réelle du service (historique client) */
  completedAt: number | null
  /** Salon dans lequel le ticket a été pris */
  shopId: string
}

export interface ClientLocation {
  lat: number
  lng: number
  /** true quand le navigateur a donné la position réelle */
  exact: boolean
  /** « Votre position » ou le lieu cherché */
  label: string
}

/** Salon réel (OpenStreetMap) ou le salon vivant de l’app. */
export interface DirectoryShop {
  id: string
  name: string
  address: string
  area: string
  lat: number
  lng: number
  phone: string | null
  hours: string | null
  /** true uniquement pour Barbershop Atlas, dont la file est réelle */
  live: boolean
}

export interface ShopFloor {
  id: string
  name: string
  city: string
  area: string
  address: string
  lat: number
  lng: number
  live: boolean
  barbers: BarberProfile[]
  tickets: Ticket[]
  services: Service[]
}

export interface SalonInfo {
  id: string
  name: string
  city: string
}

export interface AppState {
  salon: SalonInfo
  accounts: UserAccount[]
  barbers: BarberProfile[]
  tickets: Ticket[]
  services: Service[]
  sessionAccountId: string | null
  /** Salons autres que le salon vivant (file simulée, réservable côté client) */
  places: ShopFloor[]
  favoriteShopIds: string[]
  selectedShopId: string | null
  clientLocation: ClientLocation | null
  /** Derniers salons réels chargés autour de la position ou d’une recherche */
  directory: DirectoryShop[]
  shopBrowse: ShopBrowse
  clientStep: ClientStep
  selectedServiceId: string | null
  selectedPreference: TicketPreference | null
  selectedUsualBarberId: string | null
  myTicketId: string | null
  lastEstimateUpdatedAt: number
  alert: string | null
  /** Notifications ciblées par compte client */
  notificationsByAccountId: Record<string, string>
  showRuleInfo: boolean
}

export interface WaitEstimate {
  minMinutes: number
  maxMinutes: number
  peopleAhead: number
  canComeNow: boolean
}
