import { createGuestPlaces } from './shops'
import type {
  AppState,
  BarberProfile,
  Service,
  UserAccount,
} from '../types'

export const STORAGE_KEY = 'avantmoi-v6-state'

export const SERVICES: Service[] = [
  {
    id: 'coupe-homme',
    name: 'Coupe homme',
    durationMinutes: 25,
    priceMad: 50,
    active: true,
  },
  {
    id: 'coupe-masques',
    name: 'Coupe + masques',
    durationMinutes: 40,
    priceMad: 50,
    active: true,
  },
]

/** Migre l’ancien menu (barbe / coupe+barbe) vers Coupe 50 + Coupe+masques 50. */
export function migrateServices(raw: Service[] | undefined): Service[] {
  const list = (raw ?? []).map((svc) => {
    let next = {
      ...svc,
      priceMad: svc.priceMad ?? 0,
      active: svc.active ?? true,
    }
    if (next.id === 'coupe-homme') {
      next = { ...next, name: 'Coupe homme', priceMad: 50 }
    }
    if (next.id === 'coupe-barbe' || next.id === 'coupe-masques') {
      next = {
        ...next,
        id: 'coupe-masques',
        name: 'Coupe + masques',
        priceMad: 50,
        durationMinutes: next.durationMinutes || 40,
        active: true,
      }
    }
    if (next.id === 'barbe') {
      next = { ...next, active: false }
    }
    return next
  })

  const byId = new Map<string, Service>()
  for (const svc of list) {
    byId.set(svc.id, svc)
  }
  for (const seed of SERVICES) {
    if (!byId.has(seed.id)) {
      byId.set(seed.id, { ...seed })
    }
  }
  return Array.from(byId.values())
}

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
      city: null,
      loyaltyPoints: 0,
      pointsEarnedTotal: 0,
      barberId: null,
      active: true,
      createdAt: now,
    },
    {
      id: 'acc-yassine',
      phone: SALON_PHONES.yassine,
      name: 'Yassine',
      role: 'barber',
      city: null,
      loyaltyPoints: 0,
      pointsEarnedTotal: 0,
      barberId: 'barber-yassine',
      active: true,
      createdAt: now,
    },
    {
      id: 'acc-karim',
      phone: SALON_PHONES.karim,
      name: 'Karim',
      role: 'barber',
      city: null,
      loyaltyPoints: 0,
      pointsEarnedTotal: 0,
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
    clientProfileTab: 'overview',
    showAccountProfile: false,
    selectedServiceId: null,
    selectedPreference: null,
    selectedUsualBarberId: 'barber-yassine',
    myTicketId: null,
    lastEstimateUpdatedAt: now,
    alert: null,
    notificationsByAccountId: {},
    showRuleInfo: false,
    redemptions: [],
    feedbacks: [],
  }
}
