import { createGuestPlaces } from './shops'
import type {
  AppState,
  BarberProfile,
  Service,
  UserAccount,
} from '../types'

export const STORAGE_KEY = 'avantmoi-v6-state'

export const SERVICES: Service[] = [
  { id: 'coupe-homme', name: 'Coupe homme', durationMinutes: 25 },
  { id: 'barbe', name: 'Barbe', durationMinutes: 15 },
  { id: 'coupe-barbe', name: 'Coupe + barbe', durationMinutes: 35 },
]

/** Comptes initiaux du salon (connexion par numéro). */
export const SALON_PHONES = {
  admin: '0611223344',
  yassine: '0622334455',
  karim: '0633445566',
} as const

export const QUEUE_RULE_FR =
  'Ordre de passage : le plus ancien ticket éligible est appelé en premier. Un client qui demande un coiffeur précis reste dans sa file. Un client « premier disponible » peut aller chez n’importe quel coiffeur libre. Les walk-ins saisis au salon entrent dans la même file.'

function initialAccounts(now: number): UserAccount[] {
  return [
    {
      id: 'acc-admin',
      phone: SALON_PHONES.admin,
      name: 'Amine Boutahar',
      role: 'admin',
      barberId: null,
      active: true,
      createdAt: now,
    },
    {
      id: 'acc-yassine',
      phone: SALON_PHONES.yassine,
      name: 'Yassine',
      role: 'barber',
      barberId: 'barber-yassine',
      active: true,
      createdAt: now,
    },
    {
      id: 'acc-karim',
      phone: SALON_PHONES.karim,
      name: 'Karim',
      role: 'barber',
      barberId: 'barber-karim',
      active: true,
      createdAt: now,
    },
  ]
}

function initialBarbers(): BarberProfile[] {
  return [
    {
      id: 'barber-yassine',
      name: 'Yassine',
      phone: SALON_PHONES.yassine,
      accountId: 'acc-yassine',
      workStatus: 'available',
      remainingMinutes: 0,
      serviceStartedAt: null,
      serviceDurationMinutes: null,
      currentTicketId: null,
      active: true,
    },
    {
      id: 'barber-karim',
      name: 'Karim',
      phone: SALON_PHONES.karim,
      accountId: 'acc-karim',
      workStatus: 'available',
      remainingMinutes: 0,
      serviceStartedAt: null,
      serviceDurationMinutes: null,
      currentTicketId: null,
      active: true,
    },
  ]
}

/** État de départ réel : salon ouvert, file vide, coiffeurs disponibles. */
export function createInitialState(): AppState {
  const now = Date.now()
  return {
    salon: {
      id: 'salon-atlas',
      name: 'Barbershop Atlas',
      city: 'Meknès',
    },
    accounts: initialAccounts(now),
    barbers: initialBarbers(),
    tickets: [],
    services: SERVICES,
    sessionAccountId: null,
    places: createGuestPlaces(now),
    favoriteShopIds: [],
    selectedShopId: null,
    clientLocation: null,
    directory: [],
    shopBrowse: 'nearby',
    clientStep: 'discover',
    selectedServiceId: null,
    selectedPreference: null,
    selectedUsualBarberId: 'barber-yassine',
    myTicketId: null,
    lastEstimateUpdatedAt: now,
    alert: null,
    notificationsByAccountId: {},
    showRuleInfo: false,
  }
}
