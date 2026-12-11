import { boardOrder, ticketEta } from '../board.js'
import { boardAlias, isOpenTicket, publicSalon, type Auth } from '../ops.js'
import type { Feedback, PlatformState, Salon, Ticket } from '../types.js'

/** Web App Google Apps Script (google-apps-script/Code.gs). */
const DEFAULT_SHEETS_URL =
  'https://script.google.com/macros/s/AKfycbyskU-hZGXwEm_ZujFbZEPQo23rpOpZk5P-O8zkx4HwQHHem7Uvca3frGbp1L4CLYTN/exec'

/** `AVANTMOI_SHEETS_URL=off` coupe la copie (tests, démonstration). */
export function sheetsUrlFromEnv(): string | null {
  const raw = (process.env.AVANTMOI_SHEETS_URL ?? DEFAULT_SHEETS_URL).trim()
  return raw && raw !== 'off' ? raw : null
}

/** Empreinte de l’état avant une opération, pour n’envoyer que ce qui change. */
export interface SheetSnapshot {
  salons: Map<string, string>
  tickets: Map<string, string>
  feedbacks: Set<string>
}

export function sheetSnapshot(state: PlatformState | null): SheetSnapshot {
  return {
    salons: new Map((state?.salons ?? []).map((s) => [s.id, salonPrint(s)])),
    tickets: new Map((state?.tickets ?? []).map((t) => [t.id, JSON.stringify(t)])),
    feedbacks: new Set((state?.feedbacks ?? []).map((f) => f.id)),
  }
}

function salonPrint(s: Salon) {
  const { nextSeq: _seq, nextRef: _ref, refDay: _day, kioskKey: _key, ...rest } = s
  return JSON.stringify(rest)
}

const OP_LABEL: Record<string, string> = {
  'ticket.create': 'Place prise en ligne',
  'ticket.cancel': 'Place annulée par le client',
  'ticket.feedback': 'Avis client',
  'kiosk.walkin': 'Inscription à la borne',
  'kiosk.checkin': 'Arrivée confirmée à la borne',
  'staff.status': 'Statut du personnel',
  'staff.callNext': 'Client suivant appelé',
  'staff.call': 'Client appelé',
  'staff.notify': 'Client prévenu',
  'staff.start': 'Prestation commencée',
  'staff.complete': 'Prestation terminée',
  'staff.absent': 'Client absent',
  'staff.walkin': 'Client ajouté sur place',
  'manager.markPresent': 'Arrivée confirmée par le gérant',
  'manager.remove': 'Ticket retiré par le gérant',
  'manager.settings': 'Réglages du salon',
  'manager.service': 'Prestation modifiée',
  'manager.staff': 'Personnel modifié',
  'manager.kioskKey': 'Clé de borne changée',
}

const STATUS_LABEL: Record<Ticket['status'], string> = {
  waiting: 'En attente',
  called: 'Appelé',
  in_service: 'En cours',
  completed: 'Terminé',
  absent: 'Absent',
  cancelled: 'Annulé',
  expired: 'Expiré',
}

const SOURCE_LABEL: Record<Ticket['source'], string> = {
  online: 'En ligne',
  kiosk: 'Borne',
  staff: 'Équipe',
}

const CATEGORY_LABEL: Record<Salon['category'], string> = {
  barbershop: 'Barbershop',
  women: 'Coiffure femme',
  mixed: 'Salon mixte',
}

/** Lien client où le salon apparaît (/clientm hommes, /clientf femmes). */
const CLIENT_SPACE: Record<Salon['category'], string> = {
  barbershop: 'Hommes · /clientm',
  women: 'Femmes · /clientf',
  mixed: 'Hommes et femmes · /clientm + /clientf',
}

const MODE_LABEL = {
  walkin: 'Sans rendez-vous',
  appointment: 'Sur rendez-vous',
  both: 'Les deux',
} as const

const STAFF_STATUS = { available: 'Disponible', serving: 'En service', off: 'En pause' } as const

const FEEDBACK_LABEL: Record<Feedback['kind'], string> = {
  good: 'Bien',
  bad: 'Pas bien',
  reclamation: 'Réclamation',
}

const DAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']

const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Africa/Casablanca',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

function when(ts: number | null) {
  return ts ? dateFormat.format(ts) : ''
}

const yes = (v: boolean) => (v ? 'oui' : 'non')

function actorOf(state: PlatformState, auth: Auth, now: number) {
  if (auth.kioskKey) return { role: 'borne', name: 'Borne d’accueil' }
  const session = auth.token
    ? state.sessions.find((s) => s.token === auth.token && s.expiresAt > now)
    : null
  if (!session) return { role: 'client', name: '' }
  const salon = state.salons.find((s) => s.id === session.salonId)
  const person =
    salon?.staff.find((p) => p.id === session.personId) ??
    salon?.managers.find((p) => p.id === session.personId)
  return { role: session.role === 'manager' ? 'gérant' : 'personnel', name: person?.name ?? '' }
}

function salonRows(salon: Salon, updatedAt: string) {
  const serviceName = new Map(salon.services.map((s) => [s.id, s.name]))
  return {
    salon: {
      id: salon.id,
      name: salon.name,
      category: CATEGORY_LABEL[salon.category],
      city: salon.city,
      area: salon.area,
      address: salon.address,
      phone: salon.phone,
      hours: salon.hours
        .map((h, i) => `${DAYS[i]} ${h ? `${h.open}-${h.close}` : 'fermé'}`)
        .join(' · '),
      queueCapacity: salon.queueCapacity ?? '',
      ticketExpiryMinutes: salon.ticketExpiryMinutes ?? '',
      sample: yes(salon.sample),
      updatedAt,
      clientSpace: CLIENT_SPACE[salon.category],
      kioskLink: `/borne/${salon.id}`,
    },
    services: salon.services.map((s) => ({
      id: `${salon.id}:${s.id}`,
      salonId: salon.id,
      salonName: salon.name,
      name: s.name,
      kind: s.kind,
      priceMad: s.priceMad,
      durationMinutes: s.durationMinutes,
      mode: MODE_LABEL[s.mode],
      active: yes(s.active),
      updatedAt,
    })),
    staff: [
      ...salon.managers.map((m) => ({
        id: `${salon.id}:${m.id}`,
        salonId: salon.id,
        salonName: salon.name,
        role: 'Gérant',
        name: m.name,
        phone: m.phone,
        services: '',
        status: '',
        active: 'oui',
        updatedAt,
      })),
      ...salon.staff.map((p) => ({
        id: `${salon.id}:${p.id}`,
        salonId: salon.id,
        salonName: salon.name,
        role: 'Personnel',
        name: p.name,
        phone: p.phone,
        services: p.serviceIds.map((id) => serviceName.get(id) ?? id).join(', '),
        status: STAFF_STATUS[p.status],
        active: yes(p.active),
        updatedAt,
      })),
    ],
  }
}

function ticketRow(t: Ticket, salon: Salon | undefined, updatedAt: string) {
  const staffName = (id: string | null) =>
    (id && salon?.staff.find((p) => p.id === id)?.name) || ''
  const queuedFrom = t.presentAt ?? t.createdAt
  return {
    id: t.id,
    salonId: t.salonId,
    salonName: salon?.name ?? '',
    ref: t.ref,
    clientName: t.name,
    phone: t.phone ?? '',
    service: salon?.services.find((s) => s.id === t.serviceId)?.name ?? t.serviceId,
    preference: t.preference === 'staff' ? 'Mon coiffeur' : 'Premier disponible',
    preferredStaff: staffName(t.preferredStaffId),
    assignedStaff: staffName(t.assignedStaffId),
    source: SOURCE_LABEL[t.source],
    status: STATUS_LABEL[t.status],
    present: yes(t.present),
    createdAt: when(t.createdAt),
    presentAt: when(t.presentAt),
    calledAt: when(t.calledAt),
    startedAt: when(t.startedAt),
    endedAt: when(t.endedAt),
    waitMinutes: t.startedAt ? Math.max(0, Math.round((t.startedAt - queuedFrom) / 60000)) : '',
    updatedAt,
    clientSpace: salon ? CLIENT_SPACE[salon.category] : '',
    boardName: boardAlias(t.name),
  }
}

/** Classement de la file d’un salon, comme sur l’écran de la borne. */
function liveQueue(state: PlatformState, salon: Salon, now: number, updatedAt: string) {
  const view = publicSalon(state, salon, { now, enforceHours: false })
  const full = new Map(
    state.tickets.filter((t) => t.salonId === salon.id && isOpenTicket(t)).map((t) => [t.ref, t]),
  )
  const staffName = (id: string | null) =>
    (id && salon.staff.find((p) => p.id === id)?.name) || ''
  const serviceName = (id: string) => salon.services.find((s) => s.id === id)?.name ?? id
  const { chair, ranked, onTheWay } = boardOrder(view.queue)
  const row = (t: (typeof view.queue)[number], position: string, eta: string) => {
    const ticket = full.get(t.ref)
    return {
      salonId: salon.id,
      salonName: salon.name,
      position,
      ref: t.ref,
      boardName: boardAlias(ticket?.name ?? ''),
      service: serviceName(t.serviceId),
      status:
        t.status === 'called' ? 'Appelé' : t.status === 'in_service' ? 'En cours' : 'En attente',
      staff: staffName(t.assignedStaffId ?? t.preferredStaffId),
      present: yes(t.present),
      source: ticket ? SOURCE_LABEL[ticket.source] : '',
      eta,
      updatedAt,
    }
  }
  return [
    ...chair.map((t) => row(t, 'Au fauteuil', '')),
    ...ranked.map((t, i) => row(t, String(i + 1), i === 0 ? 'Prochain' : ticketEta(view, t, now))),
    ...onTheWay.map((t) => row(t, 'En chemin', ticketEta(view, t, now))),
  ]
}

function detailsOf(op: string, args: Record<string, unknown>) {
  const nested = (key: string) => {
    const value = args[key]
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  }
  if (op === 'manager.service') return String(nested('service').name ?? '')
  if (op === 'manager.staff') return String(nested('staff').name ?? '')
  if (op === 'staff.status') return String(args.status ?? '')
  return ''
}

/** Corps `syncPlatform` à envoyer, ou null si rien n’a changé côté Sheet. */
export function buildSheetSync(
  before: SheetSnapshot,
  state: PlatformState,
  op: string,
  args: Record<string, unknown>,
  auth: Auth,
  now: number,
): Record<string, unknown> | null {
  const updatedAt = when(now)
  const touched = new Set<string>()
  for (const s of state.salons) {
    if (before.salons.get(s.id) !== salonPrint(s)) touched.add(s.id)
  }
  const tickets = state.tickets.filter((t) => before.tickets.get(t.id) !== JSON.stringify(t))
  const feedbacks = state.feedbacks.filter((f) => !before.feedbacks.has(f.id))
  for (const t of tickets) touched.add(t.salonId)
  for (const f of feedbacks) touched.add(f.salonId)
  if (touched.size === 0) return null

  const salonById = new Map(state.salons.map((s) => [s.id, s]))
  const rows = [...touched]
    .map((id) => salonById.get(id))
    .filter((s): s is Salon => Boolean(s))
    .map((s) => salonRows(s, updatedAt))

  const actor = actorOf(state, auth, now)
  const label = OP_LABEL[op]
  const ticketSummary = tickets
    .map((t) => `${t.ref} ${t.name} : ${STATUS_LABEL[t.status]}${t.present ? '' : ' (à distance)'}`)
    .join(' · ')
  const salonNames = rows.map((r) => r.salon.name).join(', ')

  const stamped = <T extends object>(list: T[]) => list.map((row) => ({ ...row, stamp: now }))

  return {
    action: 'syncPlatform',
    salons: stamped(rows.map((r) => r.salon)),
    services: stamped(rows.flatMap((r) => r.services)),
    staff: stamped(rows.flatMap((r) => r.staff)),
    tickets: stamped(tickets.map((t) => ticketRow(t, salonById.get(t.salonId), updatedAt))),
    queues: [...touched]
      .map((id) => salonById.get(id))
      .filter((s): s is Salon => Boolean(s))
      .map((s) => ({ salonId: s.id, stamp: now, rows: liveQueue(state, s, now, updatedAt) })),
    feedbacks: feedbacks.map((f) => ({
      id: f.id,
      salonId: f.salonId,
      salonName: salonById.get(f.salonId)?.name ?? '',
      ticketRef: state.tickets.find((t) => t.id === f.ticketId)?.ref ?? '',
      staffName: f.staffName ?? '',
      clientLabel: f.label,
      kind: FEEDBACK_LABEL[f.kind],
      comment: f.comment,
      createdAt: when(f.createdAt),
    })),
    log: label
      ? {
          timestamp: updatedAt,
          origin: 'serveur',
          event: op,
          salon: salonNames,
          actorRole: actor.role,
          actorName: actor.name,
          summary: [label, ticketSummary].filter(Boolean).join(' — '),
          details: detailsOf(op, args),
        }
      : null,
  }
}

/** Copie de confort : une Sheet indisponible ne bloque jamais la file. */
export async function postToSheet(url: string, body: Record<string, unknown>) {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow',
      signal: AbortSignal.timeout(10_000),
    })
    const text = await res.text()
    if (!res.ok || text.includes('"ok":false')) {
      console.warn('[avantmoi-sheets]', res.status, text.slice(0, 200))
    }
  } catch (error) {
    console.warn('[avantmoi-sheets]', error instanceof Error ? error.message : error)
  }
}
