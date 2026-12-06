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
  | 'profile'

export type RedemptionStatus = 'active' | 'used'
export type ClientProfileTab = 'overview' | 'cuts' | 'rewards'
/** Avis client : bon, mauvais, ou réclamation au gérant */
export type FeedbackKind = 'good' | 'bad' | 'reclamation'

export type ShopBrowse = 'nearby' | 'favorites' | 'empty'

export interface UserAccount {
  id: string
  phone: string
  name: string
  role: UserRole
  /** Ville du client (obligatoire à l’inscription) */
  city: string | null
  /** Solde de points fidélité (clients) */
  loyaltyPoints: number
  /** Total de points déjà gagnés (jamais décrémenté) */
  pointsEarnedTotal: number
  /** Lié au profil coiffeur si role === 'barber' */
  barberId: string | null
  active: boolean
  createdAt: number
}

/** Extra marketing échangeable contre des points dans un salon. */
export interface RewardOffer {
  id: string
  shopId: string
  shopName: string
  title: string
  description: string
  /** Coût minimum typique : 10 points */
  pointsCost: number
  active: boolean
}

export interface RewardRedemption {
  id: string
  accountId: string
  rewardId: string
  shopId: string
  shopName: string
  title: string
  pointsSpent: number
  status: RedemptionStatus
  createdAt: number
  usedAt: number | null
}

/** Avis / réclamation après une coupe — visible gérant + note coiffeur */
export interface CutFeedback {
  id: string
  ticketId: string
  shopId: string
  barberId: string | null
  barberName: string | null
  accountId: string | null
  clientLabel: string
  kind: FeedbackKind
  comment: string
  createdAt: number
  readByAdmin: boolean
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
  /** Prix en dirhams (MAD) */
  priceMad: number
  /** false = retiré du menu client, conservé pour l’historique */
  active: boolean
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
  /** Points déjà crédités pour cette coupe (évite le double crédit) */
  pointsAwarded: number | null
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
  city: string
  lat: number
  lng: number
  phone: string | null
  hours: string | null
  website: string | null
  /** Courte présentation du salon */
  description: string
  /** Services mis en avant */
  services: string[]
  /** Tags marketing (ex. walk-in, barbe, VIP) */
  tags: string[]
  /** Nombre de fauteuils / coiffeurs connus */
  chairCount: number | null
  /** Seed visuelle pour la couverture du profil */
  coverSeed: string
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
  /** Onglet ouvert dans Mon profil */
  clientProfileTab: ClientProfileTab
  /** Profil compte ouvert (admin / coiffeur ; client via clientStep) */
  showAccountProfile: boolean
  selectedServiceId: string | null
  selectedPreference: TicketPreference | null
  selectedUsualBarberId: string | null
  myTicketId: string | null
  lastEstimateUpdatedAt: number
  alert: string | null
  /** Notifications ciblées par compte client */
  notificationsByAccountId: Record<string, string>
  showRuleInfo: boolean
  /** Extras échangés par les clients (points → service) */
  redemptions: RewardRedemption[]
  /** Avis et réclamations clients (vers le gérant) */
  feedbacks: CutFeedback[]
}

export interface WaitEstimate {
  minMinutes: number
  maxMinutes: number
  peopleAhead: number
  canComeNow: boolean
}
