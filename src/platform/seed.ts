import { newSecret, salonDate } from './ops.js'
import type {
  DayHours,
  PlatformService,
  PlatformState,
  Salon,
  StaffMember,
  Ticket,
} from './types.js'

export const ATLAS_ID = 'salon-atlas'
export const LINA_ID = 'salon-lina'

function everyDay(open: string, close: string): DayHours[] {
  return Array.from({ length: 7 }, () => ({ open, close }))
}

function staff(
  id: string,
  name: string,
  phone: string,
  serviceIds: string[],
): StaffMember {
  return {
    id,
    name,
    phone,
    serviceIds,
    status: 'available',
    currentTicketId: null,
    serviceStartedAt: null,
    serviceDurationMinutes: null,
    active: true,
  }
}

const ATLAS_SERVICES: PlatformService[] = [
  { id: 'coupe-homme', name: 'Coupe homme', kind: 'coupe', priceMad: 50, durationMinutes: 25, mode: 'walkin', active: true },
  { id: 'coupe-masques', name: 'Coupe + masques', kind: 'coupe', priceMad: 50, durationMinutes: 40, mode: 'walkin', active: true },
  { id: 'barbe', name: 'Barbe', kind: 'barbe', priceMad: 30, durationMinutes: 15, mode: 'walkin', active: true },
]

const LINA_SERVICES: PlatformService[] = [
  { id: 'coupe-femme', name: 'Coupe femme', kind: 'coupe', priceMad: 80, durationMinutes: 40, mode: 'walkin', active: true },
  { id: 'brushing', name: 'Brushing', kind: 'brushing', priceMad: 60, durationMinutes: 30, mode: 'walkin', active: true },
  { id: 'coloration', name: 'Coloration', kind: 'coloration', priceMad: 250, durationMinutes: 90, mode: 'appointment', active: true },
]

function salonBase(input: {
  id: string
  name: string
  category: Salon['category']
  area: string
  address: string
  phone: string
  description: string
  refPrefix: string
  kioskKey: string
  sample: boolean
  services: PlatformService[]
  staff: StaffMember[]
  managers: Salon['managers']
}): Salon {
  return {
    city: 'Meknès',
    hours: everyDay('09:00', '23:00'),
    queueCapacity: null,
    ticketExpiryMinutes: 120,
    nextSeq: 1,
    refDay: '',
    nextRef: 1,
    ...input,
  }
}

function eightDigits() {
  const arr = new Uint32Array(8)
  globalThis.crypto.getRandomValues(arr)
  return Array.from(arr, (n) => String(n % 10)).join('')
}

/** Données de départ du serveur réel. */
export function createLiveSeed(): PlatformState {
  return {
    schema: 1,
    salons: [
      salonBase({
        id: ATLAS_ID,
        name: 'Barbershop Atlas',
        category: 'barbershop',
        area: 'Hamria',
        address: 'Quartier Hamria, Meknès',
        phone: '0611223344',
        description: 'Salon pilote AvantMoi : coupes homme et barbe.',
        refPrefix: 'A',
        kioskKey: eightDigits(),
        sample: false,
        services: ATLAS_SERVICES,
        staff: [
          staff('barber-yassine', 'Yassine', '0622334455', ['coupe-homme', 'coupe-masques', 'barbe']),
          staff('barber-karim', 'Karim', '0633445566', ['coupe-homme', 'barbe']),
        ],
        managers: [{ id: 'mgr-amine', name: 'Amine Boutahar', phone: '0611223344' }],
      }),
      salonBase({
        id: LINA_ID,
        name: 'Salon Lina',
        category: 'women',
        area: 'Ville Nouvelle',
        address: 'Avenue des FAR, Meknès',
        phone: '0644556677',
        description: 'Salon d’exemple (fictif) pour tester la coiffure femme.',
        refPrefix: 'L',
        kioskKey: eightDigits(),
        sample: true,
        services: LINA_SERVICES,
        staff: [
          staff('stylist-sara', 'Sara', '0655667788', ['coupe-femme', 'brushing', 'coloration']),
          staff('stylist-nadia', 'Nadia', '0666778899', ['coupe-femme', 'brushing']),
        ],
        managers: [{ id: 'mgr-lina', name: 'Lina Berrada', phone: '0644556677' }],
      }),
    ],
    tickets: [],
    feedbacks: [],
    sessions: [],
    idem: {},
  }
}

export const DEMO_KIOSK_KEYS: Record<string, string> = {
  [ATLAS_ID]: 'demo-atlas',
  [LINA_ID]: 'demo-lina',
}

/** Téléphones des personnages de la démonstration. */
export const DEMO_PHONES = {
  atlasManager: '0661000002',
  youssef: '0661000003',
  mehdi: '0661000004',
  linaManager: '0661000005',
  sara: '0661000006',
  nadia: '0661000007',
} as const

function demoTicket(
  partial: Pick<
    Ticket,
    'id' | 'salonId' | 'seq' | 'ref' | 'name' | 'serviceId' | 'source' | 'createdAt'
  > &
    Partial<Ticket>,
): Ticket {
  const present = partial.source !== 'online'
  return {
    phone: null,
    preference: 'first',
    preferredStaffId: null,
    assignedStaffId: null,
    status: 'waiting',
    present,
    presentAt: present ? partial.createdAt : null,
    calledAt: null,
    startedAt: null,
    endedAt: null,
    notifiedAt: null,
    checkInCode: String(100000 + partial.seq * 7919).slice(0, 6),
    ownerToken: newSecret(),
    clientRef: null,
    ...partial,
  }
}

/** Démonstration : deux salons fictifs, une file déjà vivante à Atlas. */
export function createDemoSeed(now: number): PlatformState {
  const youssef = staff('demo-youssef', 'Youssef', DEMO_PHONES.youssef, ['coupe-homme', 'coupe-masques', 'barbe'])
  const mehdi = staff('demo-mehdi', 'Mehdi', DEMO_PHONES.mehdi, ['coupe-homme', 'barbe'])
  const startedAt = now - 21 * 60_000
  youssef.status = 'serving'
  youssef.currentTicketId = 'demo-t-anas'
  youssef.serviceStartedAt = startedAt
  youssef.serviceDurationMinutes = 25

  const atlas = salonBase({
    id: ATLAS_ID,
    name: 'Barbershop Atlas',
    category: 'barbershop',
    area: 'Hamria',
    address: 'Quartier Hamria, Meknès',
    phone: '0535000001',
    description: 'Données de démonstration.',
    refPrefix: 'A',
    kioskKey: DEMO_KIOSK_KEYS[ATLAS_ID],
    sample: true,
    services: ATLAS_SERVICES,
    staff: [youssef, mehdi],
    managers: [{ id: 'demo-salma', name: 'Salma El Fassi', phone: DEMO_PHONES.atlasManager }],
  })
  const lina = salonBase({
    id: LINA_ID,
    name: 'Salon Lina',
    category: 'women',
    area: 'Ville Nouvelle',
    address: 'Avenue des FAR, Meknès',
    phone: '0535000002',
    description: 'Salon fictif de démonstration.',
    refPrefix: 'L',
    kioskKey: DEMO_KIOSK_KEYS[LINA_ID],
    sample: true,
    services: LINA_SERVICES,
    staff: [
      staff('demo-sara', 'Sara', DEMO_PHONES.sara, ['coupe-femme', 'brushing', 'coloration']),
      staff('demo-nadia', 'Nadia', DEMO_PHONES.nadia, ['coupe-femme', 'brushing']),
    ],
    managers: [{ id: 'demo-lina', name: 'Lina Berrada', phone: DEMO_PHONES.linaManager }],
  })

  const tickets: Ticket[] = [
    demoTicket({
      id: 'demo-t-anas',
      salonId: ATLAS_ID,
      seq: 1,
      ref: 'A1',
      name: 'Anas',
      serviceId: 'coupe-homme',
      source: 'kiosk',
      createdAt: startedAt - 4 * 60_000,
      status: 'in_service',
      assignedStaffId: youssef.id,
      calledAt: startedAt - 60_000,
      startedAt,
    }),
    demoTicket({
      id: 'demo-t-rachid',
      salonId: ATLAS_ID,
      seq: 2,
      ref: 'A2',
      name: 'Rachid',
      serviceId: 'coupe-homme',
      source: 'kiosk',
      createdAt: now - 12 * 60_000,
      preference: 'staff',
      preferredStaffId: youssef.id,
    }),
    demoTicket({
      id: 'demo-t-omar',
      salonId: ATLAS_ID,
      seq: 3,
      ref: 'A3',
      name: 'Omar',
      serviceId: 'barbe',
      source: 'online',
      createdAt: now - 6 * 60_000,
    }),
    demoTicket({
      id: 'demo-t-meryem',
      salonId: LINA_ID,
      seq: 1,
      ref: 'L1',
      name: 'Meryem',
      serviceId: 'brushing',
      source: 'kiosk',
      createdAt: now - 8 * 60_000,
    }),
  ]
  atlas.nextSeq = 4
  atlas.nextRef = 4
  lina.nextSeq = 2
  lina.nextRef = 2
  atlas.refDay = salonDate(now)
  lina.refDay = salonDate(now)

  return {
    schema: 1,
    salons: [atlas, lina],
    tickets,
    feedbacks: [
      {
        id: 'demo-fb-1',
        salonId: ATLAS_ID,
        ticketId: 'demo-t-old',
        staffId: mehdi.id,
        staffName: 'Mehdi',
        label: 'Hicham',
        kind: 'good',
        comment: 'Coupe nette, l’attente affichée était juste.',
        createdAt: now - 2 * 24 * 60 * 60_000,
      },
    ],
    sessions: [],
    idem: {},
  }
}
