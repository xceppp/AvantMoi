import { createInitialState } from './seed'
import type {
  AppState,
  BarberProfile,
  CutFeedback,
  Ticket,
  UserAccount,
  UserRole,
} from '../types'

/** Stockage isolé : ne partage rien avec `avantmoi-v6-state`. */
export const DEMO_STORAGE_KEY = 'avantmoi-demo-v1'

export const DEMO_ACCOUNT_IDS: Record<UserRole, string> = {
  client: 'acc-demo-client',
  admin: 'acc-demo-admin',
  barber: 'acc-demo-youssef',
}

export const DEMO_BARBER_IDS = {
  youssef: 'barber-youssef',
  mehdi: 'barber-mehdi',
} as const

const PHONE = {
  client: '0661000001',
  admin: '0661000002',
  youssef: '0661000003',
  mehdi: '0661000004',
} as const

function account(
  id: string,
  phone: string,
  name: string,
  role: UserRole,
  now: number,
  extra: Partial<UserAccount> = {},
): UserAccount {
  return {
    id,
    phone,
    name,
    role,
    city: role === 'client' ? 'Meknès' : null,
    loyaltyPoints: 0,
    pointsEarnedTotal: 0,
    barberId: null,
    active: true,
    createdAt: now - 30 * 24 * 60 * 60_000,
    ...extra,
  }
}

function ticket(partial: Ticket): Ticket {
  return partial
}

/**
 * Atlas au départ de la visite :
 * - Mehdi est libre, avec deux clients qui l’ont demandé lui seul (attente longue).
 * - Youssef termine une coupe déjà presque finie (attente courte, bouton Terminer immédiat).
 * - Inès a déjà une coupe passée, donc un historique et 10 points.
 * Le ticket flexible de la prof n’existe pas encore : elle le prend pendant la démo.
 */
export function createDemoState(): AppState {
  const now = Date.now()
  const base = createInitialState()
  const chairStarted = now - 23 * 60_000
  const youssefId = DEMO_BARBER_IDS.youssef
  const mehdiId = DEMO_BARBER_IDS.mehdi

  const mehdi: BarberProfile = {
    id: mehdiId,
    name: 'Mehdi',
    phone: PHONE.mehdi,
    accountId: 'acc-demo-mehdi',
    workStatus: 'available',
    remainingMinutes: 0,
    serviceStartedAt: null,
    serviceDurationMinutes: null,
    currentTicketId: null,
    active: true,
  }

  const youssef: BarberProfile = {
    id: youssefId,
    name: 'Youssef',
    phone: PHONE.youssef,
    accountId: DEMO_ACCOUNT_IDS.barber,
    workStatus: 'serving',
    remainingMinutes: 2,
    serviceStartedAt: chairStarted,
    serviceDurationMinutes: 25,
    currentTicketId: 't-demo-chair',
    active: true,
  }

  const pastAt = now - 6 * 24 * 60 * 60_000

  const tickets: Ticket[] = [
    ticket({
      id: 't-demo-past',
      label: 'Inès Bennani',
      phone: PHONE.client,
      serviceId: 'coupe-homme',
      preference: 'first_available',
      preferredBarberId: null,
      assignedBarberId: youssefId,
      status: 'completed',
      source: 'app',
      createdAt: pastAt,
      clientAccountId: DEMO_ACCOUNT_IDS.client,
      comingSoonNotifiedAt: null,
      estimateAnchorAt: null,
      estimateMaxMinutes: null,
      completedAt: pastAt + 30 * 60_000,
      pointsAwarded: 10,
      shopId: 'salon-atlas',
    }),
    ticket({
      id: 't-demo-chair',
      label: 'Anas',
      phone: null,
      serviceId: 'coupe-homme',
      preference: 'first_available',
      preferredBarberId: null,
      assignedBarberId: youssefId,
      status: 'in_service',
      source: 'walkin',
      createdAt: chairStarted,
      clientAccountId: null,
      comingSoonNotifiedAt: null,
      estimateAnchorAt: null,
      estimateMaxMinutes: null,
      completedAt: null,
      pointsAwarded: null,
      shopId: 'salon-atlas',
    }),
    ticket({
      id: 't-demo-rachid',
      label: 'Rachid',
      phone: null,
      serviceId: 'coupe-homme',
      preference: 'usual',
      preferredBarberId: mehdiId,
      assignedBarberId: null,
      status: 'waiting',
      source: 'walkin',
      createdAt: now - 22 * 60_000,
      clientAccountId: null,
      comingSoonNotifiedAt: null,
      estimateAnchorAt: null,
      estimateMaxMinutes: null,
      completedAt: null,
      pointsAwarded: null,
      shopId: 'salon-atlas',
    }),
    ticket({
      id: 't-demo-samir',
      label: 'Samir',
      phone: null,
      serviceId: 'coupe-masques',
      preference: 'usual',
      preferredBarberId: mehdiId,
      assignedBarberId: null,
      status: 'waiting',
      source: 'walkin',
      createdAt: now - 14 * 60_000,
      clientAccountId: null,
      comingSoonNotifiedAt: null,
      estimateAnchorAt: null,
      estimateMaxMinutes: null,
      completedAt: null,
      pointsAwarded: null,
      shopId: 'salon-atlas',
    }),
  ]

  const feedbacks: CutFeedback[] = [
    {
      id: 'fb-demo-hicham',
      ticketId: 't-demo-hicham',
      shopId: 'salon-atlas',
      barberId: mehdiId,
      barberName: 'Mehdi',
      accountId: null,
      clientLabel: 'Hicham',
      kind: 'good',
      comment: 'Coupe nette, l’attente affichée était juste.',
      createdAt: now - 2 * 24 * 60 * 60_000,
      readByAdmin: false,
    },
  ]

  return {
    ...base,
    accounts: [
      account(
        DEMO_ACCOUNT_IDS.client,
        PHONE.client,
        'Inès Bennani',
        'client',
        now,
        { loyaltyPoints: 10, pointsEarnedTotal: 10 },
      ),
      account(DEMO_ACCOUNT_IDS.admin, PHONE.admin, 'Salma El Fassi', 'admin', now),
      account(
        DEMO_ACCOUNT_IDS.barber,
        PHONE.youssef,
        'Youssef Alaoui',
        'barber',
        now,
        { barberId: youssefId },
      ),
      account('acc-demo-mehdi', PHONE.mehdi, 'Mehdi Chraïbi', 'barber', now, {
        barberId: mehdiId,
      }),
    ],
    // Mehdi en premier : « Mon coiffeur » s’ouvre sur la file longue.
    barbers: [mehdi, youssef],
    tickets,
    feedbacks,
    sessionAccountId: null,
    selectedUsualBarberId: mehdiId,
    clientStep: 'discover',
    clientProfileTab: 'overview',
    showAccountProfile: false,
    selectedServiceId: null,
    selectedPreference: null,
    selectedShopId: null,
    myTicketId: null,
    clientLocation: null,
    directory: [],
    favoriteShopIds: [],
    shopBrowse: 'nearby',
    notificationsByAccountId: {},
    redemptions: [],
    alert: null,
    showRuleInfo: false,
    lastEstimateUpdatedAt: now,
  }
}
