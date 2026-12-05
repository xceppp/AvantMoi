/**
 * Export high-quality presentation screenshots for Client / Admin / Barber.
 * Usage: node scripts/export-presentation-shots.mjs
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const OUT = path.join(ROOT, 'presentation-shots')
const BASE = process.env.AVANTMOI_URL || 'http://localhost:5173'
const STORAGE_KEY = 'avantmoi-v6-state'

const now = Date.now()

function barber(id, name, phone, status = 'available') {
  const serving = status === 'serving'
  return {
    id,
    name,
    phone,
    accountId: `acc-${id}`,
    workStatus: status,
    remainingMinutes: serving ? 12 : 0,
    serviceStartedAt: serving ? now - 8 * 60_000 : null,
    serviceDurationMinutes: serving ? 25 : null,
    currentTicketId: serving ? `t-seed-${id}` : null,
    active: true,
  }
}

function ticket(partial) {
  return {
    phone: null,
    preferredBarberId: null,
    assignedBarberId: null,
    source: 'app',
    clientAccountId: null,
    comingSoonNotifiedAt: null,
    estimateAnchorAt: null,
    estimateMaxMinutes: null,
    completedAt: null,
    shopId: 'salon-atlas',
    ...partial,
  }
}

const accounts = [
  {
    id: 'acc-admin',
    phone: '0611223344',
    name: 'Amine Boutahar',
    role: 'admin',
    barberId: null,
    active: true,
    createdAt: now - 86400000,
  },
  {
    id: 'acc-yassine',
    phone: '0622334455',
    name: 'Yassine',
    role: 'barber',
    barberId: 'barber-yassine',
    active: true,
    createdAt: now - 86000000,
  },
  {
    id: 'acc-karim',
    phone: '0633445566',
    name: 'Karim',
    role: 'barber',
    barberId: 'barber-karim',
    active: true,
    createdAt: now - 85000000,
  },
  {
    id: 'acc-client',
    phone: '0644556677',
    name: 'Amine Client',
    role: 'client',
    barberId: null,
    active: true,
    createdAt: now - 84000000,
  },
]

const services = [
  { id: 'coupe-homme', name: 'Coupe homme', durationMinutes: 25 },
  { id: 'barbe', name: 'Barbe', durationMinutes: 15 },
  { id: 'coupe-barbe', name: 'Coupe + barbe', durationMinutes: 35 },
]

const barbers = [
  barber('barber-yassine', 'Yassine', '0622334455', 'serving'),
  barber('barber-karim', 'Karim', '0633445566', 'available'),
]

const baseTickets = [
  ticket({
    id: 't-seed-barber-yassine',
    label: 'Client en cours · Yassine',
    serviceId: 'coupe-homme',
    preference: 'usual',
    preferredBarberId: 'barber-yassine',
    assignedBarberId: 'barber-yassine',
    status: 'in_service',
    source: 'walkin',
    createdAt: now - 20 * 60_000,
  }),
  ticket({
    id: 't-seed-omar',
    label: 'Omar',
    serviceId: 'coupe-homme',
    preference: 'usual',
    preferredBarberId: 'barber-yassine',
    status: 'waiting',
    source: 'walkin',
    createdAt: now - 8 * 60_000,
  }),
  ticket({
    id: 't-hist-1',
    label: 'Amine Client',
    phone: '0644556677',
    serviceId: 'coupe-homme',
    preference: 'usual',
    preferredBarberId: 'barber-yassine',
    assignedBarberId: 'barber-yassine',
    status: 'completed',
    clientAccountId: 'acc-client',
    createdAt: now - 7 * 86400000,
    completedAt: now - 7 * 86400000 + 40 * 60_000,
  }),
  ticket({
    id: 't-hist-2',
    label: 'Amine Client',
    phone: '0644556677',
    serviceId: 'coupe-barbe',
    preference: 'first_available',
    assignedBarberId: 'barber-karim',
    status: 'completed',
    clientAccountId: 'acc-client',
    createdAt: now - 2 * 86400000,
    completedAt: now - 2 * 86400000 + 50 * 60_000,
  }),
]

const directory = [
  {
    id: 'salon-atlas',
    name: 'Barbershop Atlas',
    address: 'Avenue Mohammed V',
    area: 'Hamria',
    lat: 33.8938,
    lng: -5.5547,
    phone: '0535123456',
    hours: '09:00–21:00',
    live: true,
  },
  {
    id: 'salon-medina',
    name: 'Medina Barber',
    address: 'Rue Rouamzine',
    area: 'Médina',
    lat: 33.8956,
    lng: -5.5682,
    phone: null,
    hours: '10:00–20:00',
    live: false,
  },
  {
    id: 'salon-ville',
    name: 'Cut & Style Ville Nouvelle',
    address: 'Bd Hassan II',
    area: 'Ville Nouvelle',
    lat: 33.8991,
    lng: -5.5472,
    phone: '0535987654',
    hours: '09:30–21:30',
    live: false,
  },
]

function makeState(overrides = {}) {
  return {
    salon: { id: 'salon-atlas', name: 'Barbershop Atlas', city: 'Meknès' },
    accounts,
    barbers,
    tickets: baseTickets,
    services,
    sessionAccountId: null,
    places: [],
    favoriteShopIds: ['salon-atlas'],
    selectedShopId: null,
    clientLocation: {
      lat: 33.8938,
      lng: -5.5547,
      exact: true,
      label: 'Votre position · Meknès',
    },
    directory,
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
    ...overrides,
  }
}

const shots = [
  {
    file: '01-client-login.png',
    route: '/client',
    state: makeState(),
  },
  {
    file: '02-client-discover.png',
    route: '/client',
    state: makeState({
      sessionAccountId: 'acc-client',
      clientStep: 'discover',
    }),
  },
  {
    file: '03-client-salon-home.png',
    route: '/client',
    state: makeState({
      sessionAccountId: 'acc-client',
      clientStep: 'home',
      selectedShopId: 'salon-atlas',
    }),
  },
  {
    file: '04-client-service.png',
    route: '/client',
    state: makeState({
      sessionAccountId: 'acc-client',
      clientStep: 'service',
      selectedShopId: 'salon-atlas',
    }),
  },
  {
    file: '05-client-compare-waits.png',
    route: '/client',
    state: makeState({
      sessionAccountId: 'acc-client',
      clientStep: 'compare',
      selectedShopId: 'salon-atlas',
      selectedServiceId: 'coupe-homme',
      selectedPreference: null,
    }),
  },
  {
    file: '06-client-ticket-live.png',
    route: '/client',
    state: makeState({
      sessionAccountId: 'acc-client',
      clientStep: 'ticket',
      selectedShopId: 'salon-atlas',
      selectedServiceId: 'coupe-homme',
      selectedPreference: 'usual',
      myTicketId: 't-mine-live',
      tickets: [
        ...baseTickets,
        ticket({
          id: 't-mine-live',
          label: 'Amine Client',
          phone: '0644556677',
          serviceId: 'coupe-homme',
          preference: 'usual',
          preferredBarberId: 'barber-yassine',
          status: 'waiting',
          clientAccountId: 'acc-client',
          createdAt: now - 60_000,
          estimateAnchorAt: now,
          estimateMaxMinutes: 40,
        }),
      ],
      alert: null,
    }),
  },
  {
    file: '07-client-history.png',
    route: '/client',
    state: makeState({
      sessionAccountId: 'acc-client',
      clientStep: 'history',
      selectedShopId: 'salon-atlas',
    }),
  },
  {
    file: '08-admin-login.png',
    route: '/admin',
    state: makeState(),
  },
  {
    file: '09-admin-dashboard.png',
    route: '/admin',
    state: makeState({
      sessionAccountId: 'acc-admin',
      tickets: [
        ...baseTickets,
        ticket({
          id: 't-walk-hassan',
          label: 'Hassan',
          serviceId: 'barbe',
          preference: 'first_available',
          status: 'waiting',
          source: 'walkin',
          createdAt: now - 3 * 60_000,
        }),
      ],
    }),
  },
  {
    file: '10-barber-login.png',
    route: '/barber1',
    state: makeState(),
  },
  {
    file: '11-barber-queue.png',
    route: '/barber1',
    state: makeState({
      sessionAccountId: 'acc-yassine',
      tickets: [
        ...baseTickets,
        ticket({
          id: 't-next-nabil',
          label: 'Nabil',
          serviceId: 'coupe-homme',
          preference: 'usual',
          preferredBarberId: 'barber-yassine',
          status: 'waiting',
          createdAt: now - 4 * 60_000,
        }),
      ],
    }),
  },
  {
    file: '12-barber-notify.png',
    route: '/barber1',
    state: makeState({
      sessionAccountId: 'acc-karim',
      barbers: [
        barber('barber-yassine', 'Yassine', '0622334455', 'serving'),
        {
          ...barber('barber-karim', 'Karim', '0633445566', 'serving'),
          remainingMinutes: 8,
          serviceStartedAt: now - 17 * 60_000,
          serviceDurationMinutes: 25,
          currentTicketId: 't-karim-current',
        },
      ],
      tickets: [
        ticket({
          id: 't-karim-current',
          label: 'Samir',
          serviceId: 'coupe-homme',
          preference: 'first_available',
          assignedBarberId: 'barber-karim',
          status: 'in_service',
          createdAt: now - 20 * 60_000,
        }),
        ticket({
          id: 't-next-flex',
          label: 'Amine Client',
          phone: '0644556677',
          serviceId: 'coupe-homme',
          preference: 'first_available',
          status: 'waiting',
          clientAccountId: 'acc-client',
          createdAt: now - 5 * 60_000,
        }),
      ],
    }),
  },
]

async function shot(page, file) {
  await page.waitForTimeout(450)
  const target =
    (await page.$('.app-screen')) ||
    (await page.$('.portal-shell')) ||
    (await page.$('body'))
  const outPath = path.join(OUT, file)
  if (target) {
    await target.screenshot({ path: outPath, type: 'png' })
  } else {
    await page.screenshot({ path: outPath, type: 'png', fullPage: true })
  }
  console.log('saved', file)
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch({
    headless: true,
    channel: 'chrome',
  })
  const context = await browser.newContext({
    viewport: { width: 430, height: 932 },
    deviceScaleFactor: 3,
    locale: 'fr-MA',
  })
  const page = await context.newPage()

  for (const item of shots) {
    await context.clearCookies()
    await page.addInitScript(
      ({ key, state }) => {
        localStorage.setItem(key, JSON.stringify(state))
      },
      { key: STORAGE_KEY, state: item.state },
    )
    await page.goto(`${BASE}${item.route}`, { waitUntil: 'networkidle' })
    await shot(page, item.file)
    // clear init script pollution between navigations by new page
    await page.evaluate((key) => localStorage.removeItem(key), STORAGE_KEY)
  }

  // Also export wide desktop board of the three portals side concept: client home full page
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.addInitScript(
    ({ key, state }) => {
      localStorage.setItem(key, JSON.stringify(state))
    },
    {
      key: STORAGE_KEY,
      state: makeState({
        sessionAccountId: 'acc-client',
        clientStep: 'discover',
      }),
    },
  )
  await page.goto(`${BASE}/client`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  await page.screenshot({
    path: path.join(OUT, '13-client-discover-desktop.png'),
    type: 'png',
    fullPage: true,
  })
  console.log('saved 13-client-discover-desktop.png')

  await browser.close()

  const index = shots
    .map((s, i) => `${i + 1}. ${s.file}`)
    .concat(['13. 13-client-discover-desktop.png'])
    .join('\n')
  fs.writeFileSync(
    path.join(OUT, 'README.txt'),
    `AvantMoi — captures présentation (haute résolution, 3x)\n\n${index}\n\nDossier: ${OUT}\n`,
    'utf8',
  )
  console.log('\nAll shots in:', OUT)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
