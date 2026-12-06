import type { BarberProfile, Service, ShopFloor, Ticket } from '../types'

const GUEST_SERVICES: Service[] = [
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

export const LIVE_SHOP_ID = 'salon-atlas'

export const MEKNES_CENTER = { lat: 33.8938, lng: -5.5547 }

function chair(
  id: string,
  name: string,
  phone: string,
  status: BarberProfile['workStatus'],
  now: number,
): BarberProfile {
  const serving = status === 'serving'
  return {
    id,
    name,
    phone,
    accountId: `acc-${id}`,
    workStatus: status,
    remainingMinutes: serving ? 15 : 0,
    serviceStartedAt: serving ? now - 10 * 60_000 : null,
    serviceDurationMinutes: serving ? 25 : null,
    currentTicketId: null,
    active: true,
  }
}

function waitingTicket(
  id: string,
  shopId: string,
  label: string,
  serviceId: string,
  createdAt: number,
): Ticket {
  return {
    id,
    label,
    phone: null,
    serviceId,
    preference: 'first_available',
    preferredBarberId: null,
    assignedBarberId: null,
    status: 'waiting',
    source: 'walkin',
    createdAt,
    clientAccountId: null,
    comingSoonNotifiedAt: null,
    estimateAnchorAt: null,
    estimateMaxMinutes: null,
    completedAt: null,
    pointsAwarded: null,
    shopId,
  }
}

function place(
  input: Omit<ShopFloor, 'services' | 'live'> & { services?: Service[] },
): ShopFloor {
  return { ...input, live: false, services: input.services ?? GUEST_SERVICES }
}

/** Salons autour de Meknès. Atlas est le salon vivant (file réelle). */
export function createGuestPlaces(now: number): ShopFloor[] {
  return [
    place({
      id: 'salon-medina',
      name: 'Medina Barber',
      city: 'Meknès',
      area: 'Médina',
      address: 'Rue Rouamzine',
      lat: 33.8956,
      lng: -5.5682,
      barbers: [
        chair('medina-anas', 'Anas', '0610101101', 'serving', now),
        chair('medina-omar', 'Omar', '0610101102', 'serving', now),
      ],
      tickets: [
        waitingTicket('t-medina-1', 'salon-medina', 'Hassan', 'coupe-homme', now - 18 * 60_000),
        waitingTicket('t-medina-2', 'salon-medina', 'Mehdi', 'coupe-masques', now - 12 * 60_000),
        waitingTicket('t-medina-3', 'salon-medina', 'Sara', 'coupe-homme', now - 6 * 60_000),
      ],
    }),
    place({
      id: 'salon-fauteuil',
      name: 'Le Fauteuil',
      city: 'Meknès',
      area: 'Ville nouvelle',
      address: 'Avenue Mohammed V',
      lat: 33.8728,
      lng: -5.5374,
      barbers: [
        chair('fauteuil-adam', 'Adam', '0610101201', 'available', now),
        chair('fauteuil-ilyas', 'Ilyas', '0610101202', 'available', now),
      ],
      tickets: [],
    }),
    place({
      id: 'salon-coupe',
      name: 'Coupe Club',
      city: 'Meknès',
      area: 'Marjane',
      address: 'Route de Fès',
      lat: 33.8662,
      lng: -5.5078,
      barbers: [
        chair('coupe-bilal', 'Bilal', '0610101301', 'serving', now),
        chair('coupe-reda', 'Reda', '0610101302', 'available', now),
      ],
      tickets: [
        waitingTicket('t-coupe-1', 'salon-coupe', 'Ayoub', 'coupe-homme', now - 9 * 60_000),
      ],
    }),
    place({
      id: 'salon-room',
      name: 'Barber Room',
      city: 'Meknès',
      area: 'Borj Moulay Omar',
      address: 'Boulevard Allal Ben Abdellah',
      lat: 33.9051,
      lng: -5.5516,
      barbers: [
        chair('room-hamza', 'Hamza', '0610101401', 'available', now),
        chair('room-nabil', 'Nabil', '0610101402', 'available', now),
      ],
      tickets: [],
    }),
    place({
      id: 'salon-oliviers',
      name: 'Les Oliviers',
      city: 'Meknès',
      area: 'Sidi Saïd',
      address: 'Quartier Sidi Saïd',
      lat: 33.8784,
      lng: -5.5812,
      barbers: [
        chair('olivier-samir', 'Samir', '0610101501', 'serving', now),
        chair('olivier-walid', 'Walid', '0610101502', 'serving', now),
      ],
      tickets: [
        waitingTicket('t-oliv-1', 'salon-oliviers', 'Khalid', 'coupe-homme', now - 25 * 60_000),
        waitingTicket('t-oliv-2', 'salon-oliviers', 'Amine', 'coupe-masques', now - 20 * 60_000),
        waitingTicket('t-oliv-3', 'salon-oliviers', 'Youssef', 'coupe-masques', now - 14 * 60_000),
        waitingTicket('t-oliv-4', 'salon-oliviers', 'Hicham', 'coupe-homme', now - 4 * 60_000),
      ],
    }),
  ]
}
