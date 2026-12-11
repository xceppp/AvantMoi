import type { PlatformState } from '../types.js'
import type { Loaded, StateStore } from './handler.js'
import { sheetsUrlFromEnv } from './sheets.js'

/** Les lectures (files affichées, sondages) peuvent dater d’un instant ; les écritures relisent toujours. */
const READ_CACHE_MS = 1500

interface StateReply {
  ok: boolean
  error?: string
  version?: number
  state?: string | null
  saved?: boolean
}

/**
 * La file partagée vit dans la Google Sheet (onglet caché « _etat »), via le
 * Web App Apps Script. `save` n’écrit que si la version n’a pas bougé.
 */
export class SheetStore implements StateStore {
  private cache: { at: number; version: number; text: string | null } | null = null
  private url: string
  private secret: string

  constructor(url: string, secret: string) {
    this.url = url
    this.secret = secret
  }

  private async call(body: Record<string, unknown>): Promise<StateReply> {
    const res = await fetch(this.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...body, secret: this.secret }),
      redirect: 'follow',
      signal: AbortSignal.timeout(20_000),
    })
    const text = await res.text()
    let reply: StateReply
    try {
      reply = JSON.parse(text) as StateReply
    } catch {
      throw new Error(`Google Sheet : réponse illisible (${res.status}) ${text.slice(0, 120)}`)
    }
    if (!reply.ok) throw new Error(`Google Sheet : ${reply.error ?? 'erreur'}`)
    return reply
  }

  async load(fresh = false): Promise<Loaded> {
    const cached = this.cache
    if (!fresh && cached && Date.now() - cached.at < READ_CACHE_MS) {
      return { version: cached.version, state: cached.text ? (JSON.parse(cached.text) as PlatformState) : null }
    }
    const reply = await this.call({ action: 'stateGet' })
    const version = Number(reply.version ?? 0)
    const text = reply.state || null
    this.cache = { at: Date.now(), version, text }
    return { version, state: text ? (JSON.parse(text) as PlatformState) : null }
  }

  async save(state: PlatformState, expectedVersion: number): Promise<boolean> {
    const text = JSON.stringify(state)
    const reply = await this.call({ action: 'stateSave', expectedVersion, state: text })
    if (!reply.saved) {
      this.cache = null
      return false
    }
    this.cache = { at: Date.now(), version: Number(reply.version ?? expectedVersion + 1), text }
    return true
  }
}

/** `AVANTMOI_SHEET_SECRET` protège la lecture et l’écriture de la file dans la Sheet. */
export function sheetStoreFromEnv(): SheetStore | null {
  const url = sheetsUrlFromEnv()
  const secret = process.env.AVANTMOI_SHEET_SECRET?.trim()
  if (!url || !secret) return null
  return new SheetStore(url, secret)
}
