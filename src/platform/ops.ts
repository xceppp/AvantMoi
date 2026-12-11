import { estimateWait, staffCanServe } from './estimate.js'
import type {
  DayHours,
  Feedback,
  FeedbackKind,
  ManagerView,
  OwnerTicket,
  PlatformService,
  PlatformState,
  PublicSalon,
  PublicTicket,
  Salon,
  SalonCategory,
  ServiceKind,
  ServiceMode,
  StaffMember,
  StaffSession,
  StaffTicket,
  StaffView,
  TestAccess,
  Ticket,
  TicketPreference,
  TicketSource,
} from './types.js'

export const TIME_ZONE = 'Africa/Casablanca'
const SESSION_MS = 14 * 24 * 60 * 60_000
const IDEM_MS = 24 * 60 * 60_000
const KEEP_CLOSED_TICKETS_MS = 3 * 24 * 60 * 60_000

/** Raccourcis de test : ne jamais l’exposer quand l’accès test est coupé. */
export function testAccessView(state: PlatformState): TestAccess {
  return {
    enabled: true,
    salons: state.salons.map((salon) => ({
      id: salon.id,
      name: salon.name,
      category: salon.category,
      kioskKey: salon.kioskKey,
      managers: salon.managers.map((m) => ({ name: m.name, phone: m.phone })),
      staff: salon.staff.filter((p) => p.active).map((p) => ({ name: p.name, phone: p.phone })),
      pendingCheckins: state.tickets
        .filter((t) => t.salonId === salon.id && t.status === 'waiting' && !t.present)
        .sort((a, b) => a.seq - b.seq)
        .map((t) => ({ ref: t.ref, name: t.name, code: t.checkInCode })),
    })),
  }
}

export class PlatformError extends Error {
  code: string
  status: number
  constructor(code: string, message: string, status = 400) {
    super(message)
    this.code = code
    this.status = status
  }
}

export interface Auth {
  token?: string | null
  kioskKey?: string | null
}

export interface OpRequest {
  op: string
  args?: Record<string, unknown>
  auth?: Auth
}

export interface OpOptions {
  now: number
  /** Les horaires bloquent la prise de place (désactivé en démonstration). */
  enforceHours: boolean
}

export interface OpResult {
  changed: boolean
  data: unknown
}

/* ---------- utilitaires ---------- */

let tape: { values: string[]; at: number } | null = null

/** Rejoue les mêmes tirages au hasard : une action rejouée garde ses identifiants et jetons. */
export function withRandomTape<T>(values: string[], fn: () => T): T {
  const previous = tape
  tape = { values, at: 0 }
  try {
    return fn()
  } finally {
    tape = previous
  }
}

function taped(make: () => string) {
  if (!tape) return make()
  if (tape.at < tape.values.length) return tape.values[tape.at++]
  const value = make()
  tape.values.push(value)
  tape.at += 1
  return value
}

function randomHex(bytes: number) {
  return taped(() => {
    const arr = new Uint8Array(bytes)
    globalThis.crypto.getRandomValues(arr)
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')
  })
}

function randomDigits(count: number) {
  return taped(() => {
    const arr = new Uint32Array(count)
    globalThis.crypto.getRandomValues(arr)
    return Array.from(arr, (n) => String(n % 10)).join('')
  })
}

export function newId(prefix: string) {
  return `${prefix}-${randomHex(6)}`
}

export function newSecret() {
  return randomHex(16)
}

export function phoneKey(raw: string) {
  const digits = raw.replace(/\D/g, '')
  return digits.slice(-9)
}

function str(value: unknown, max = 80): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function num(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

const OPEN_STATUSES = new Set(['waiting', 'called', 'in_service'])

export function isOpenTicket(t: Ticket) {
  return OPEN_STATUSES.has(t.status)
}

function salonClock(now: number) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return {
    day: days.indexOf(get('weekday')),
    date: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  }
}

export function salonDate(now: number) {
  return salonClock(now).date
}

function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}

export function isOpenAt(hours: (DayHours | null)[], now: number) {
  const clock = salonClock(now)
  const today = hours[clock.day]
  if (!today) return false
  const open = toMinutes(today.open)
  const close = toMinutes(today.close)
  if (close <= open) return clock.minutes >= open || clock.minutes < close
  return clock.minutes >= open && clock.minutes < close
}

function getSalon(state: PlatformState, salonId: unknown): Salon {
  const salon = state.salons.find((s) => s.id === salonId)
  if (!salon) throw new PlatformError('salon_unknown', 'Salon introuvable.', 404)
  return salon
}

function getTicket(state: PlatformState, ticketId: unknown): Ticket {
  const ticket = state.tickets.find((t) => t.id === ticketId)
  if (!ticket) throw new PlatformError('ticket_unknown', 'Place introuvable.', 404)
  return ticket
}

function serviceOf(salon: Salon, serviceId: string) {
  return salon.services.find((s) => s.id === serviceId) ?? null
}

/* ---------- nettoyage ---------- */

/** Expire les places à distance trop anciennes et purge les vieilles données. */
export function sweep(state: PlatformState, now: number): boolean {
  let changed = false
  for (const salon of state.salons) {
    if (!salon.ticketExpiryMinutes) continue
    const limit = salon.ticketExpiryMinutes * 60_000
    for (const t of state.tickets) {
      if (
        t.salonId === salon.id &&
        t.status === 'waiting' &&
        !t.present &&
        now - t.createdAt > limit
      ) {
        t.status = 'expired'
        t.endedAt = now
        changed = true
      }
    }
  }
  const before = state.tickets.length
  state.tickets = state.tickets.filter(
    (t) => isOpenTicket(t) || !t.endedAt || now - t.endedAt < KEEP_CLOSED_TICKETS_MS,
  )
  if (state.tickets.length !== before) changed = true
  const sessions = state.sessions.length
  state.sessions = state.sessions.filter((s) => s.expiresAt > now)
  if (state.sessions.length !== sessions) changed = true
  for (const [key, entry] of Object.entries(state.idem)) {
    if (now - entry.at > IDEM_MS) {
      delete state.idem[key]
      changed = true
    }
  }
  return changed
}

/* ---------- vues ---------- */

function publicTicket(t: Ticket): PublicTicket {
  return {
    ref: t.ref,
    seq: t.seq,
    serviceId: t.serviceId,
    preference: t.preference,
    preferredStaffId: t.preferredStaffId,
    assignedStaffId: t.assignedStaffId,
    status: t.status as PublicTicket['status'],
    present: t.present,
  }
}

/** Nom affiché sur l’écran public de la borne : jamais le nom complet. */
export function boardAlias(name: string) {
  const [first = '', last = ''] = name.trim().split(/\s+/)
  const cap = first.charAt(0).toUpperCase() + first.slice(1)
  return last ? `${cap} ${last.charAt(0).toUpperCase()}.` : cap
}

function openTickets(state: PlatformState, salonId: string) {
  return state.tickets
    .filter((t) => t.salonId === salonId && isOpenTicket(t))
    .sort((a, b) => a.seq - b.seq)
}

function notStartedCount(state: PlatformState, salonId: string) {
  return state.tickets.filter(
    (t) => t.salonId === salonId && (t.status === 'waiting' || t.status === 'called'),
  ).length
}

export function publicSalon(
  state: PlatformState,
  salon: Salon,
  opts: OpOptions,
): PublicSalon {
  const pending = notStartedCount(state, salon.id)
  return {
    id: salon.id,
    name: salon.name,
    category: salon.category,
    city: salon.city,
    area: salon.area,
    address: salon.address,
    phone: salon.phone,
    description: salon.description,
    hours: salon.hours,
    openNow: opts.enforceHours ? isOpenAt(salon.hours, opts.now) : true,
    sample: salon.sample,
    queueCapacity: salon.queueCapacity,
    capacityLeft:
      salon.queueCapacity === null
        ? null
        : Math.max(0, salon.queueCapacity - pending),
    services: salon.services.filter((s) => s.active),
    staff: salon.staff
      .filter((s) => s.active)
      .map((s) => ({
        id: s.id,
        name: s.name,
        status: s.status,
        serviceIds: s.serviceIds,
        serviceStartedAt: s.serviceStartedAt,
        serviceDurationMinutes: s.serviceDurationMinutes,
      })),
    queue: openTickets(state, salon.id).map(publicTicket),
    serverTime: opts.now,
  }
}

function staffTicket(t: Ticket): StaffTicket {
  return {
    ...publicTicket(t),
    id: t.id,
    name: t.name,
    source: t.source,
    presentAt: t.presentAt,
    createdAt: t.createdAt,
    notifiedAt: t.notifiedAt,
  }
}

function ownerTicket(state: PlatformState, t: Ticket): OwnerTicket {
  return {
    id: t.id,
    ref: t.ref,
    seq: t.seq,
    salonId: t.salonId,
    name: t.name,
    serviceId: t.serviceId,
    preference: t.preference,
    preferredStaffId: t.preferredStaffId,
    assignedStaffId: t.assignedStaffId,
    status: t.status,
    source: t.source,
    present: t.present,
    createdAt: t.createdAt,
    notifiedAt: t.notifiedAt,
    checkInCode: t.checkInCode,
    token: t.ownerToken,
    feedbackGiven: state.feedbacks.some((f) => f.ticketId === t.id),
  }
}

function personName(salon: Salon, session: StaffSession) {
  if (session.role === 'manager') {
    return salon.managers.find((m) => m.id === session.personId)?.name ?? 'Gérant'
  }
  return salon.staff.find((s) => s.id === session.personId)?.name ?? 'Équipe'
}

function staffView(
  state: PlatformState,
  salon: Salon,
  session: StaffSession,
  opts: OpOptions,
): StaffView {
  return {
    salon: publicSalon(state, salon, opts),
    me: {
      id: session.personId,
      name: personName(salon, session),
      role: session.role,
    },
    tickets: openTickets(state, salon.id).map(staffTicket),
  }
}

function managerView(
  state: PlatformState,
  salon: Salon,
  session: StaffSession,
  opts: OpOptions,
): ManagerView {
  return {
    ...staffView(state, salon, session, opts),
    settings: {
      category: salon.category,
      phone: salon.phone,
      hours: salon.hours,
      queueCapacity: salon.queueCapacity,
      ticketExpiryMinutes: salon.ticketExpiryMinutes,
      kioskKey: salon.kioskKey,
    },
    staffFull: salon.staff,
    servicesAll: salon.services,
    feedbacks: state.feedbacks
      .filter((f) => f.salonId === salon.id)
      .sort((a, b) => b.createdAt - a.createdAt),
    recent: state.tickets
      .filter((t) => t.salonId === salon.id && !isOpenTicket(t))
      .sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))
      .slice(0, 20)
      .map(staffTicket),
  }
}

/* ---------- authentification ---------- */

function requireSession(
  state: PlatformState,
  auth: Auth | undefined,
  role: 'staff' | 'manager' | 'any',
  now: number,
): { session: StaffSession; salon: Salon } {
  const token = auth?.token
  const session = token
    ? state.sessions.find((s) => s.token === token && s.expiresAt > now)
    : undefined
  if (!session) {
    throw new PlatformError('auth', 'Session expirée. Reconnectez-vous.', 401)
  }
  if (role !== 'any' && session.role !== role) {
    throw new PlatformError('forbidden', 'Accès réservé.', 403)
  }
  const salon = getSalon(state, session.salonId)
  if (session.role === 'staff') {
    const me = salon.staff.find((s) => s.id === session.personId)
    if (!me || !me.active) {
      throw new PlatformError('auth', 'Ce compte n’est plus actif.', 401)
    }
  }
  return { session, salon }
}

function requireKiosk(state: PlatformState, auth: Auth | undefined, salonId: unknown) {
  const salon = getSalon(state, salonId)
  if (!auth?.kioskKey || auth.kioskKey !== salon.kioskKey) {
    throw new PlatformError(
      'kiosk_auth',
      'Cette tablette n’est pas associée à ce salon. Demandez la clé au gérant.',
      401,
    )
  }
  return salon
}

function me(salon: Salon, session: StaffSession): StaffMember {
  const staff = salon.staff.find((s) => s.id === session.personId)
  if (!staff) throw new PlatformError('forbidden', 'Accès réservé à l’équipe.', 403)
  return staff
}

/* ---------- création de place ---------- */

interface CreateInput {
  serviceId: string
  preference: TicketPreference
  staffId: string | null
  name: string
  phone: string | null
  clientRef: string | null
}

function readCreateInput(args: Record<string, unknown>): CreateInput {
  const preference: TicketPreference = args.preference === 'staff' ? 'staff' : 'first'
  return {
    serviceId: str(args.serviceId),
    preference,
    staffId: preference === 'staff' ? str(args.staffId) || null : null,
    name: str(args.name, 40),
    phone: str(args.phone, 20) || null,
    clientRef: str(args.clientRef) || null,
  }
}

function nextRef(salon: Salon, now: number) {
  const today = salonClock(now).date
  if (salon.refDay !== today) {
    salon.refDay = today
    salon.nextRef = 1
  }
  const ref = `${salon.refPrefix}${salon.nextRef}`
  salon.nextRef = salon.nextRef >= 999 ? 1 : salon.nextRef + 1
  return ref
}

function uniqueCode(state: PlatformState) {
  for (let i = 0; i < 50; i += 1) {
    const code = randomDigits(6)
    if (!state.tickets.some((t) => t.checkInCode === code && isOpenTicket(t))) {
      return code
    }
  }
  throw new PlatformError('busy', 'Réessayez dans un instant.', 503)
}

function createTicket(
  state: PlatformState,
  salon: Salon,
  input: CreateInput,
  source: TicketSource,
  opts: OpOptions,
): Ticket {
  if (!input.name) {
    throw new PlatformError('name_required', 'Indiquez un prénom ou un pseudo.')
  }
  const service = serviceOf(salon, input.serviceId)
  if (!service || !service.active) {
    throw new PlatformError('service_unknown', 'Ce service n’est pas proposé.')
  }
  if (service.mode === 'appointment') {
    throw new PlatformError(
      'appointment_only',
      `${service.name} se fait uniquement sur rendez-vous.`,
    )
  }
  if (source !== 'staff' && opts.enforceHours && !isOpenAt(salon.hours, opts.now)) {
    throw new PlatformError('closed', `${salon.name} est fermé en ce moment.`)
  }
  const qualified = salon.staff.filter(
    (s) => s.active && s.serviceIds.includes(service.id),
  )
  if (input.preference === 'staff') {
    const wanted = qualified.find((s) => s.id === input.staffId)
    if (!wanted) {
      throw new PlatformError(
        'staff_unqualified',
        'Ce membre de l’équipe ne fait pas ce service.',
      )
    }
    if (wanted.status === 'off') {
      throw new PlatformError(
        'staff_off',
        `${wanted.name} n’est pas disponible pour le moment. Choisissez « Premier disponible ».`,
      )
    }
  } else if (!qualified.some((s) => s.status !== 'off')) {
    throw new PlatformError(
      'no_staff',
      'Personne n’est disponible pour ce service en ce moment.',
    )
  }
  if (
    salon.queueCapacity !== null &&
    notStartedCount(state, salon.id) >= salon.queueCapacity
  ) {
    throw new PlatformError('full', 'La file est complète pour le moment.')
  }
  if (input.clientRef) {
    const open = state.tickets.find(
      (t) => t.clientRef === input.clientRef && isOpenTicket(t),
    )
    if (open) {
      throw new PlatformError(
        'already_open',
        'Vous avez déjà une place en cours. Annulez-la avant d’en prendre une autre.',
        409,
      )
    }
  }
  const present = source !== 'online'
  const ticket: Ticket = {
    id: newId('t'),
    salonId: salon.id,
    seq: salon.nextSeq,
    ref: nextRef(salon, opts.now),
    name: input.name,
    phone: input.phone,
    serviceId: service.id,
    preference: input.preference,
    preferredStaffId: input.preference === 'staff' ? input.staffId : null,
    assignedStaffId: null,
    status: 'waiting',
    source,
    present,
    presentAt: present ? opts.now : null,
    createdAt: opts.now,
    calledAt: null,
    startedAt: null,
    endedAt: null,
    notifiedAt: null,
    checkInCode: uniqueCode(state),
    ownerToken: newSecret(),
    clientRef: input.clientRef,
  }
  salon.nextSeq += 1
  state.tickets.push(ticket)
  return ticket
}

/** Réponse de la borne : prénom seulement, jamais le code. */
function kioskTicket(state: PlatformState, salon: Salon, t: Ticket, opts: OpOptions) {
  const view = publicSalon(state, salon, opts)
  const estimate = estimateWait(
    view,
    {
      serviceId: t.serviceId,
      preference: t.preference,
      staffId: t.preferredStaffId,
      seq: t.seq,
    },
    opts.now,
  )
  return {
    ref: t.ref,
    firstName: t.name.split(/\s+/)[0],
    status: t.status,
    serviceId: t.serviceId,
    preference: t.preference,
    preferredStaffId: t.preferredStaffId,
    assignedStaffId: t.assignedStaffId,
    estimate,
    salon: view,
  }
}

export function parseCheckInCode(raw: string) {
  const text = raw.trim()
  const qr = /^AVANTMOI:([^:]+):(\d{6})$/i.exec(text)
  if (qr) return { salonId: qr[1], code: qr[2] }
  return { salonId: null, code: text.replace(/\D/g, '') }
}

export function qrPayload(salonId: string, code: string) {
  return `AVANTMOI:${salonId}:${code}`
}

/* ---------- actions de l’équipe ---------- */

function myOpenTicket(state: PlatformState, salon: Salon, staff: StaffMember) {
  return state.tickets.find(
    (t) =>
      t.salonId === salon.id &&
      t.assignedStaffId === staff.id &&
      (t.status === 'called' || t.status === 'in_service'),
  )
}

function assertFree(state: PlatformState, salon: Salon, staff: StaffMember) {
  if (staff.status === 'off') {
    throw new PlatformError('staff_off', 'Passez en « Disponible » avant d’appeler.')
  }
  const busy = myOpenTicket(state, salon, staff)
  if (busy) {
    throw new PlatformError(
      'busy',
      busy.status === 'called'
        ? `Vous avez déjà appelé ${busy.ref}. Démarrez ou marquez absent.`
        : `Terminez d’abord le service de ${busy.ref}.`,
      409,
    )
  }
}

function eligibleFor(t: Ticket, staff: StaffMember) {
  return staffCanServe(staff, t)
}

function callTicket(t: Ticket, staff: StaffMember, now: number) {
  t.status = 'called'
  t.assignedStaffId = staff.id
  t.calledAt = now
}

function staffName(salon: Salon, id: string | null) {
  return salon.staff.find((s) => s.id === id)?.name ?? 'un collègue'
}

/* ---------- réglages du gérant ---------- */

const CATEGORIES: SalonCategory[] = ['barbershop', 'women', 'mixed']
const KINDS: ServiceKind[] = ['coupe', 'barbe', 'brushing', 'coloration', 'soin']
const MODES: ServiceMode[] = ['walkin', 'appointment', 'both']

function readHours(raw: unknown): (DayHours | null)[] {
  if (!Array.isArray(raw) || raw.length !== 7) {
    throw new PlatformError('invalid', 'Horaires invalides.')
  }
  return raw.map((day) => {
    if (!day) return null
    const open = str((day as DayHours).open, 5)
    const close = str((day as DayHours).close, 5)
    if (!/^\d{2}:\d{2}$/.test(open) || !/^\d{2}:\d{2}$/.test(close)) {
      throw new PlatformError('invalid', 'Horaires invalides (format HH:MM).')
    }
    return { open, close }
  })
}

function phoneTaken(state: PlatformState, phone: string, exceptId: string | null) {
  const key = phoneKey(phone)
  return state.salons.some(
    (salon) =>
      salon.staff.some((s) => s.id !== exceptId && phoneKey(s.phone) === key) ||
      salon.managers.some((m) => m.id !== exceptId && phoneKey(m.phone) === key),
  )
}

/* ---------- exécution ---------- */

function withIdem(
  state: PlatformState,
  scope: string,
  args: Record<string, unknown>,
  run: () => unknown,
  now = Date.now(),
): OpResult {
  const key = str(args.idemKey, 64)
  if (key) {
    const hit = state.idem[`${scope}:${key}`]
    if (hit) return { changed: false, data: hit.result }
  }
  const data = run()
  if (key) state.idem[`${scope}:${key}`] = { at: now, result: data }
  return { changed: true, data }
}

/**
 * Exécute une opération sur l’état (modifié sur place).
 * Le serveur et la démonstration utilisent exactement ce code.
 */
export function runOp(
  state: PlatformState,
  req: OpRequest,
  opts: OpOptions,
): OpResult {
  const args = req.args ?? {}
  const now = opts.now
  const read = (data: unknown): OpResult => ({ changed: false, data })
  const write = (data: unknown): OpResult => ({ changed: true, data })

  switch (req.op) {
    case 'salons.list':
      return read(state.salons.map((s) => publicSalon(state, s, opts)))

    case 'salon.get':
      return read(publicSalon(state, getSalon(state, args.salonId), opts))

    case 'ticket.create': {
      const salon = getSalon(state, args.salonId)
      return withIdem(state, `create:${salon.id}`, args, () => {
        const ticket = createTicket(state, salon, readCreateInput(args), 'online', opts)
        return ownerTicket(state, ticket)
      })
    }

    case 'ticket.get': {
      const ticket = getTicket(state, args.ticketId)
      if (ticket.ownerToken !== args.token) {
        throw new PlatformError('forbidden', 'Place introuvable.', 404)
      }
      const salon = getSalon(state, ticket.salonId)
      return read({
        ticket: ownerTicket(state, ticket),
        salon: publicSalon(state, salon, opts),
      })
    }

    case 'ticket.cancel': {
      const ticket = getTicket(state, args.ticketId)
      if (ticket.ownerToken !== args.token) {
        throw new PlatformError('forbidden', 'Place introuvable.', 404)
      }
      if (ticket.status !== 'waiting' && ticket.status !== 'called') {
        return read(ownerTicket(state, ticket))
      }
      ticket.status = 'cancelled'
      ticket.endedAt = now
      return write(ownerTicket(state, ticket))
    }

    case 'ticket.feedback': {
      const ticket = getTicket(state, args.ticketId)
      if (ticket.ownerToken !== args.token) {
        throw new PlatformError('forbidden', 'Place introuvable.', 404)
      }
      if (state.feedbacks.some((f) => f.ticketId === ticket.id)) {
        return read({ ok: true })
      }
      const salon = getSalon(state, ticket.salonId)
      const kinds: FeedbackKind[] = ['good', 'bad', 'reclamation']
      const kind = kinds.includes(args.kind as FeedbackKind)
        ? (args.kind as FeedbackKind)
        : 'good'
      const feedback: Feedback = {
        id: newId('fb'),
        salonId: salon.id,
        ticketId: ticket.id,
        staffId: ticket.assignedStaffId,
        staffName: ticket.assignedStaffId
          ? staffName(salon, ticket.assignedStaffId)
          : null,
        label: ticket.name,
        kind,
        comment: str(args.comment, 500),
        createdAt: now,
      }
      state.feedbacks.push(feedback)
      return write({ ok: true })
    }

    /* --- borne --- */

    case 'kiosk.get': {
      const salon = requireKiosk(state, req.auth, args.salonId)
      const view = publicSalon(state, salon, opts)
      const aliases = new Map(openTickets(state, salon.id).map((t) => [t.ref, boardAlias(t.name)]))
      return read({ ...view, queue: view.queue.map((t) => ({ ...t, alias: aliases.get(t.ref) })) })
    }

    case 'kiosk.walkin': {
      const salon = requireKiosk(state, req.auth, args.salonId)
      return withIdem(state, `kwalk:${salon.id}`, args, () => {
        const input = readCreateInput(args)
        input.clientRef = null
        input.phone = null
        const ticket = createTicket(state, salon, input, 'kiosk', opts)
        return kioskTicket(state, salon, ticket, opts)
      })
    }

    case 'kiosk.checkin': {
      const salon = requireKiosk(state, req.auth, args.salonId)
      const parsed = parseCheckInCode(str(args.code, 80))
      if (parsed.salonId && parsed.salonId !== salon.id) {
        const other = state.salons.find((s) => s.id === parsed.salonId)
        throw new PlatformError(
          'other_salon',
          `Cette place est pour ${other?.name ?? 'un autre salon'}, pas pour ${salon.name}.`,
        )
      }
      if (parsed.code.length !== 6) {
        throw new PlatformError('code_unknown', 'Le code contient 6 chiffres.')
      }
      const matches = state.tickets
        .filter((t) => t.checkInCode === parsed.code)
        .sort((a, b) => Number(isOpenTicket(b)) - Number(isOpenTicket(a)) || b.createdAt - a.createdAt)
      const ticket = matches[0]
      if (!ticket) {
        throw new PlatformError('code_unknown', 'Code inconnu. Vérifiez les 6 chiffres.')
      }
      if (ticket.salonId !== salon.id) {
        const other = state.salons.find((s) => s.id === ticket.salonId)
        throw new PlatformError(
          'other_salon',
          `Cette place est pour ${other?.name ?? 'un autre salon'}, pas pour ${salon.name}.`,
        )
      }
      const closed: Record<string, string> = {
        cancelled: 'Cette place a été annulée. Prenez une nouvelle place sur cet écran.',
        expired: 'Cette place a expiré. Prenez une nouvelle place sur cet écran.',
        completed: 'Ce passage est déjà terminé.',
        absent: 'Vous avez été appelé en votre absence. Prenez une nouvelle place ou adressez-vous à l’équipe.',
      }
      if (closed[ticket.status]) {
        throw new PlatformError(`ticket_${ticket.status}`, closed[ticket.status])
      }
      if (ticket.present) return read(kioskTicket(state, salon, ticket, opts))
      ticket.present = true
      ticket.presentAt = now
      return write(kioskTicket(state, salon, ticket, opts))
    }

    /* --- connexion équipe --- */

    case 'auth.login': {
      const key = phoneKey(str(args.phone, 30))
      const role = args.role === 'manager' ? 'manager' : 'staff'
      if (key.length < 9) {
        throw new PlatformError('invalid', 'Numéro incomplet.')
      }
      for (const salon of state.salons) {
        const person =
          role === 'manager'
            ? salon.managers.find((m) => phoneKey(m.phone) === key)
            : salon.staff.find((s) => s.active && phoneKey(s.phone) === key)
        if (person) {
          const session: StaffSession = {
            token: newSecret(),
            role,
            salonId: salon.id,
            personId: person.id,
            expiresAt: now + SESSION_MS,
          }
          state.sessions.push(session)
          return write({
            token: session.token,
            role,
            salonId: salon.id,
            salonName: salon.name,
            personId: person.id,
            name: person.name,
          })
        }
      }
      throw new PlatformError(
        'unknown_phone',
        role === 'manager'
          ? 'Aucun gérant avec ce numéro.'
          : 'Aucun membre de l’équipe avec ce numéro. Demandez au gérant de vous ajouter.',
        404,
      )
    }

    case 'auth.logout': {
      const before = state.sessions.length
      state.sessions = state.sessions.filter((s) => s.token !== req.auth?.token)
      return { changed: before !== state.sessions.length, data: { ok: true } }
    }

    /* --- équipe --- */

    case 'staff.view': {
      const { session, salon } = requireSession(state, req.auth, 'any', now)
      return read(
        session.role === 'manager'
          ? managerView(state, salon, session, opts)
          : staffView(state, salon, session, opts),
      )
    }

    case 'staff.status': {
      const { session, salon } = requireSession(state, req.auth, 'staff', now)
      const staff = me(salon, session)
      const next = args.status === 'off' ? 'off' : 'available'
      if (staff.status === 'serving') {
        throw new PlatformError('busy', 'Terminez d’abord le service en cours.', 409)
      }
      if (next === 'off' && myOpenTicket(state, salon, staff)) {
        throw new PlatformError('busy', 'Un client est appelé pour vous.', 409)
      }
      staff.status = next
      return write(staffView(state, salon, session, opts))
    }

    case 'staff.callNext': {
      const { session, salon } = requireSession(state, req.auth, 'staff', now)
      return withIdem(state, `call:${session.personId}`, args, () => {
        const staff = me(salon, session)
        assertFree(state, salon, staff)
        const candidates = openTickets(state, salon.id).filter(
          (t) => t.status === 'waiting' && eligibleFor(t, staff),
        )
        const next = candidates.find((t) => t.present)
        if (!next) {
          const remote = candidates.length
          throw new PlatformError(
            'none_present',
            remote > 0
              ? `Aucun client présent pour vous. ${remote} place${remote > 1 ? 's' : ''} à distance pas encore arrivée${remote > 1 ? 's' : ''}.`
              : 'Aucun client en attente pour vous.',
            409,
          )
        }
        callTicket(next, staff, now)
        return staffTicket(next)
      })
    }

    case 'staff.call': {
      const { session, salon } = requireSession(state, req.auth, 'staff', now)
      const staff = me(salon, session)
      const ticket = getTicket(state, args.ticketId)
      if (ticket.salonId !== salon.id) {
        throw new PlatformError('forbidden', 'Ce ticket n’est pas dans votre salon.', 403)
      }
      if (ticket.status === 'called' && ticket.assignedStaffId === staff.id) {
        return read(staffTicket(ticket))
      }
      if (ticket.status !== 'waiting') {
        throw new PlatformError(
          'taken',
          ticket.assignedStaffId
            ? `${ticket.ref} vient d’être appelé par ${staffName(salon, ticket.assignedStaffId)}.`
            : `${ticket.ref} n’est plus en attente.`,
          409,
        )
      }
      if (!eligibleFor(ticket, staff)) {
        throw new PlatformError('not_eligible', `${ticket.ref} n’est pas pour vous.`, 409)
      }
      if (!ticket.present) {
        throw new PlatformError(
          'not_present',
          `${ticket.ref} n’est pas encore arrivé. Il doit passer à la borne.`,
          409,
        )
      }
      assertFree(state, salon, staff)
      callTicket(ticket, staff, now)
      return write(staffTicket(ticket))
    }

    case 'staff.notify': {
      const { salon } = requireSession(state, req.auth, 'any', now)
      const ticket = getTicket(state, args.ticketId)
      if (ticket.salonId !== salon.id || ticket.status !== 'waiting') {
        throw new PlatformError('invalid', 'Ce client n’est plus en attente.', 409)
      }
      ticket.notifiedAt = now
      return write(staffTicket(ticket))
    }

    case 'staff.start': {
      const { session, salon } = requireSession(state, req.auth, 'staff', now)
      const staff = me(salon, session)
      const ticket = myOpenTicket(state, salon, staff)
      if (!ticket || ticket.status !== 'called') {
        throw new PlatformError('invalid', 'Aucun client appelé à démarrer.', 409)
      }
      ticket.status = 'in_service'
      ticket.startedAt = now
      ticket.present = true
      staff.status = 'serving'
      staff.currentTicketId = ticket.id
      staff.serviceStartedAt = now
      staff.serviceDurationMinutes =
        serviceOf(salon, ticket.serviceId)?.durationMinutes ?? 30
      return write(staffView(state, salon, session, opts))
    }

    case 'staff.complete': {
      const { session, salon } = requireSession(state, req.auth, 'staff', now)
      const staff = me(salon, session)
      const ticket = myOpenTicket(state, salon, staff)
      if (!ticket || ticket.status !== 'in_service') {
        throw new PlatformError('invalid', 'Aucun service en cours.', 409)
      }
      ticket.status = 'completed'
      ticket.endedAt = now
      staff.status = 'available'
      staff.currentTicketId = null
      staff.serviceStartedAt = null
      staff.serviceDurationMinutes = null
      return write(staffView(state, salon, session, opts))
    }

    case 'staff.absent': {
      const { session, salon } = requireSession(state, req.auth, 'staff', now)
      const staff = me(salon, session)
      const ticket = myOpenTicket(state, salon, staff)
      if (!ticket || ticket.status !== 'called') {
        throw new PlatformError('invalid', 'Aucun client appelé.', 409)
      }
      ticket.status = 'absent'
      ticket.endedAt = now
      return write(staffView(state, salon, session, opts))
    }

    case 'staff.walkin': {
      const { salon } = requireSession(state, req.auth, 'any', now)
      return withIdem(state, `swalk:${salon.id}`, args, () => {
        const input = readCreateInput(args)
        input.clientRef = null
        const ticket = createTicket(state, salon, input, 'staff', opts)
        return staffTicket(ticket)
      })
    }

    /* --- gérant --- */

    case 'manager.markPresent': {
      const { salon } = requireSession(state, req.auth, 'manager', now)
      const ticket = getTicket(state, args.ticketId)
      if (ticket.salonId !== salon.id || ticket.status !== 'waiting') {
        throw new PlatformError('invalid', 'Ce client n’est plus en attente.', 409)
      }
      if (ticket.present) return read(staffTicket(ticket))
      ticket.present = true
      ticket.presentAt = now
      return write(staffTicket(ticket))
    }

    case 'manager.remove': {
      const { salon } = requireSession(state, req.auth, 'manager', now)
      const ticket = getTicket(state, args.ticketId)
      if (ticket.salonId !== salon.id) {
        throw new PlatformError('forbidden', 'Ce ticket n’est pas dans votre salon.', 403)
      }
      if (ticket.status !== 'waiting' && ticket.status !== 'called') {
        throw new PlatformError('invalid', 'Ce client n’est plus en attente.', 409)
      }
      ticket.status = 'cancelled'
      ticket.endedAt = now
      return write(staffTicket(ticket))
    }

    case 'manager.settings': {
      const { session, salon } = requireSession(state, req.auth, 'manager', now)
      const category = args.category as SalonCategory
      if (!CATEGORIES.includes(category)) {
        throw new PlatformError('invalid', 'Catégorie invalide.')
      }
      const capacity = num(args.queueCapacity)
      const expiry = num(args.ticketExpiryMinutes)
      if (capacity !== null && (capacity < 1 || capacity > 200)) {
        throw new PlatformError('invalid', 'Capacité entre 1 et 200, ou vide.')
      }
      if (expiry !== null && (expiry < 10 || expiry > 600)) {
        throw new PlatformError('invalid', 'Expiration entre 10 et 600 minutes, ou vide.')
      }
      salon.category = category
      salon.hours = readHours(args.hours)
      salon.queueCapacity = capacity === null ? null : Math.round(capacity)
      salon.ticketExpiryMinutes = expiry === null ? null : Math.round(expiry)
      salon.phone = str(args.phone, 20)
      return write(managerView(state, salon, session, opts))
    }

    case 'manager.service': {
      const { session, salon } = requireSession(state, req.auth, 'manager', now)
      const raw = (args.service ?? {}) as Record<string, unknown>
      const name = str(raw.name, 40)
      const price = num(raw.priceMad)
      const minutes = num(raw.durationMinutes)
      if (!name) throw new PlatformError('invalid', 'Nom du service requis.')
      if (price === null || price < 0) throw new PlatformError('invalid', 'Prix invalide.')
      if (minutes === null || minutes < 5 || minutes > 480) {
        throw new PlatformError('invalid', 'Durée entre 5 et 480 minutes.')
      }
      const kind = KINDS.includes(raw.kind as ServiceKind) ? (raw.kind as ServiceKind) : 'coupe'
      const mode = MODES.includes(raw.mode as ServiceMode) ? (raw.mode as ServiceMode) : 'walkin'
      const existing = salon.services.find((s) => s.id === raw.id)
      const service: PlatformService = {
        id: existing?.id ?? newId('svc'),
        name,
        kind,
        priceMad: Math.round(price),
        durationMinutes: Math.round(minutes),
        mode,
        active: raw.active === undefined ? true : Boolean(raw.active),
      }
      if (existing) Object.assign(existing, service)
      else salon.services.push(service)
      return write(managerView(state, salon, session, opts))
    }

    case 'manager.staff': {
      const { session, salon } = requireSession(state, req.auth, 'manager', now)
      const raw = (args.staff ?? {}) as Record<string, unknown>
      const name = str(raw.name, 40)
      const phone = str(raw.phone, 20)
      if (!name) throw new PlatformError('invalid', 'Nom requis.')
      if (phoneKey(phone).length < 9) throw new PlatformError('invalid', 'Numéro incomplet.')
      const existing = salon.staff.find((s) => s.id === raw.id)
      if (phoneTaken(state, phone, existing?.id ?? null)) {
        throw new PlatformError('phone_taken', 'Ce numéro est déjà utilisé.', 409)
      }
      const serviceIds = Array.isArray(raw.serviceIds)
        ? raw.serviceIds.filter(
            (id): id is string =>
              typeof id === 'string' && salon.services.some((s) => s.id === id),
          )
        : []
      const active = raw.active === undefined ? true : Boolean(raw.active)
      if (existing) {
        if (!active && existing.status === 'serving') {
          throw new PlatformError('busy', `${existing.name} est en plein service.`, 409)
        }
        existing.name = name
        existing.phone = phone
        existing.serviceIds = serviceIds
        existing.active = active
      } else {
        salon.staff.push({
          id: newId('staff'),
          name,
          phone,
          serviceIds,
          status: 'available',
          currentTicketId: null,
          serviceStartedAt: null,
          serviceDurationMinutes: null,
          active,
        })
      }
      return write(managerView(state, salon, session, opts))
    }

    case 'manager.kioskKey': {
      const { session, salon } = requireSession(state, req.auth, 'manager', now)
      salon.kioskKey = randomDigits(8)
      return write(managerView(state, salon, session, opts))
    }

    default:
      throw new PlatformError('unknown_op', `Opération inconnue : ${req.op}`, 400)
  }
}

export const READ_ONLY_OPS = new Set([
  'salons.list',
  'salon.get',
  'ticket.get',
  'kiosk.get',
  'staff.view',
])
