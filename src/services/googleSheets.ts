import type { AppState, UserAccount, UserRole } from '../types'

export const SHEETS_CONFIG_KEY = 'avantmoi-sheets-config'

/** La démo coupe toute écriture Sheet. Le salon réel laisse le flag à true. */
let sheetsSyncEnabled = true

export function setSheetsSyncEnabled(enabled: boolean) {
  sheetsSyncEnabled = enabled
}

/** URL Web App Google Sheet (AvantMoi) */
export const DEFAULT_SHEETS_URL =
  'https://script.google.com/macros/s/AKfycbyskU-hZGXwEm_ZujFbZEPQo23rpOpZk5P-O8zkx4HwQHHem7Uvca3frGbp1L4CLYTN/exec'

export interface SheetsConfig {
  webAppUrl: string
  lastSyncAt: number | null
  lastError: string | null
  lastOkAt: number | null
}

export interface SheetActivityEvent {
  event: string
  summary: string
  entityType?: string
  entityId?: string
  payload?: Record<string, unknown>
  actor?: UserAccount | null
}

export function loadSheetsConfig(): SheetsConfig {
  const fromEnv = (
    import.meta.env.VITE_GOOGLE_SHEETS_URL as string | undefined
  )?.trim()
  const fallback = fromEnv || DEFAULT_SHEETS_URL
  try {
    const raw = localStorage.getItem(SHEETS_CONFIG_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as SheetsConfig
      return {
        webAppUrl: parsed.webAppUrl || fallback,
        lastSyncAt: parsed.lastSyncAt ?? null,
        lastError: parsed.lastError ?? null,
        lastOkAt: parsed.lastOkAt ?? null,
      }
    }
  } catch {
    /* ignore */
  }
  return {
    webAppUrl: fallback,
    lastSyncAt: null,
    lastError: null,
    lastOkAt: null,
  }
}

export function saveSheetsConfig(config: SheetsConfig) {
  localStorage.setItem(SHEETS_CONFIG_KEY, JSON.stringify(config))
}

function roleLabel(role: UserRole | undefined) {
  if (role === 'admin') return 'admin'
  if (role === 'barber') return 'barber'
  if (role === 'client') return 'client'
  return ''
}

async function postToSheet(url: string, body: Record<string, unknown>) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
    redirect: 'follow',
  })
  const text = await res.text()
  try {
    return JSON.parse(text) as { ok?: boolean; error?: string }
  } catch {
    return { ok: res.ok, error: text.slice(0, 200) }
  }
}

export async function pingSheets(url: string) {
  const res = await fetch(url, { method: 'GET', redirect: 'follow' })
  const text = await res.text()
  try {
    return JSON.parse(text) as { ok?: boolean; error?: string; message?: string }
  } catch {
    return { ok: false, error: 'Réponse invalide du Web App Google' }
  }
}

function mapClient(account: UserAccount) {
  return {
    id: account.id,
    phone: account.phone,
    name: account.name,
    role: account.role,
    city: account.city ?? '',
    loyaltyPoints: account.loyaltyPoints ?? 0,
    pointsEarnedTotal: account.pointsEarnedTotal ?? 0,
    barberId: account.barberId ?? '',
    active: account.active ? 'oui' : 'non',
    createdAt: new Date(account.createdAt).toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

/**
 * Le téléphone n’envoie que ce qu’il possède encore : comptes clients, points
 * et récompenses. Salons, équipes, tickets et avis partent du serveur.
 */
function mapStateRows(state: AppState) {
  const clients = state.accounts.filter((a) => a.role === 'client').map(mapClient)
  const redemptions = state.redemptions.map((r) => ({
    id: r.id,
    accountId: r.accountId,
    rewardId: r.rewardId,
    shopId: r.shopId,
    shopName: r.shopName,
    title: r.title,
    pointsSpent: r.pointsSpent,
    status: r.status,
    createdAt: new Date(r.createdAt).toISOString(),
    usedAt: r.usedAt ? new Date(r.usedAt).toISOString() : '',
    updatedAt: new Date().toISOString(),
  }))
  return { clients, redemptions }
}

/** Sync complet + ligne d’activité (si event fourni). */
export async function syncStateToSheets(
  state: AppState,
  event?: SheetActivityEvent,
): Promise<{ ok: boolean; error?: string }> {
  if (!sheetsSyncEnabled) {
    return {
      ok: false,
      error: 'La démonstration n’écrit pas dans Google Sheet.',
    }
  }
  const config = loadSheetsConfig()
  if (!config.webAppUrl) {
    return { ok: false, error: 'URL Google Sheet non configurée' }
  }

  const actor =
    event?.actor ??
    state.accounts.find((a) => a.id === state.sessionAccountId) ??
    null
  const rows = mapStateRows(state)

  const body: Record<string, unknown> = {
    action: 'syncAll',
    ...rows,
  }

  if (event) {
    body.log = {
      timestamp: new Date().toISOString(),
      origin: 'application',
      event: event.event,
      actorRole: roleLabel(actor?.role),
      actorName: actor?.name ?? '',
      actorPhone: actor?.phone ?? '',
      entityType: event.entityType ?? '',
      entityId: event.entityId ?? '',
      summary: event.summary,
      payload: event.payload ?? {},
    }
  }

  try {
    const result = await postToSheet(config.webAppUrl, body)
    const next: SheetsConfig = {
      ...config,
      lastSyncAt: Date.now(),
      lastError: result.ok === false ? result.error || 'Erreur Sheet' : null,
      lastOkAt: result.ok === false ? config.lastOkAt : Date.now(),
    }
    saveSheetsConfig(next)
    window.dispatchEvent(new CustomEvent('avantmoi-sheets-config'))
    return result.ok === false
      ? { ok: false, error: result.error || 'Erreur Sheet' }
      : { ok: true }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    saveSheetsConfig({
      ...config,
      lastSyncAt: Date.now(),
      lastError: message,
    })
    window.dispatchEvent(new CustomEvent('avantmoi-sheets-config'))
    return { ok: false, error: message }
  }
}

/** Fire-and-forget après une action métier. */
export function queueSheetsSync(state: AppState, event: SheetActivityEvent) {
  if (!sheetsSyncEnabled) return
  void syncStateToSheets(state, event)
}
