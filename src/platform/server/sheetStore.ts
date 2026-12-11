import type { PlatformState } from '../types.js'
import type { Loaded, Replay, StateStore } from './handler.js'
import { sheetsUrlFromEnv } from './sheets.js'

/** En dessous : la copie en mémoire est servie telle quelle. */
const READ_CACHE_MS = 1500
/** En dessous : servie tout de suite, et relue en arrière-plan. Au-delà : relue avant de répondre. */
const STALE_MS = 5 * 60_000
const SAVE_RETRIES = 4

interface StateReply {
  ok: boolean
  error?: string
  version?: number
  state?: string | null
  saved?: boolean
}

interface Known {
  /** Version locale : version de la Sheet + écritures pas encore envoyées. */
  version: number
  text: string | null
  at: number
}

/**
 * La file partagée vit dans la Google Sheet (onglet caché « _etat »), via le
 * Web App Apps Script. Les actions répondent depuis la mémoire ; l’envoi à la
 * Sheet suit en arrière-plan avec contrôle de version. Si une autre instance a
 * écrit entre-temps, les actions en attente sont rejouées sur son état.
 */
export class SheetStore implements StateStore {
  private url: string
  private secret: string
  private defer?: (task: Promise<unknown>) => void
  private known: Known | null = null
  private remoteVersion = 0
  private pending: Replay[] = []
  private flushing: Promise<void> | null = null
  private refreshing: Promise<void> | null = null

  constructor(url: string, secret: string, defer?: (task: Promise<unknown>) => void) {
    this.url = url
    this.secret = secret
    this.defer = defer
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

  private view(fresh: boolean): Loaded {
    const known = this.known
    return {
      version: known?.version ?? 0,
      state: known?.text ? (JSON.parse(known.text) as PlatformState) : null,
      fresh,
    }
  }

  private async fetchRemote() {
    const reply = await this.call({ action: 'stateGet' })
    const version = Number(reply.version ?? 0)
    // Des écritures locales attendent : c’est l’envoi qui réconciliera avec la Sheet.
    // Une relecture un peu ancienne est sans risque : l’envoi suivant est refusé par la version.
    if (this.pending.length) return
    this.remoteVersion = version
    this.known = { version, text: reply.state || null, at: Date.now() }
  }

  private refreshSoon() {
    if (this.refreshing) return
    this.refreshing = this.fetchRemote()
      .catch((error) => console.error('[avantmoi] relecture Sheet', error))
      .finally(() => {
        this.refreshing = null
      })
    this.defer?.(this.refreshing)
  }

  async load(fresh = false): Promise<Loaded> {
    if (this.pending.length) {
      if (fresh) await this.flush()
      return this.view(fresh)
    }
    const known = this.known
    if (!fresh && known) {
      const age = Date.now() - known.at
      if (age < READ_CACHE_MS) return this.view(false)
      if (age < STALE_MS) {
        this.refreshSoon()
        return this.view(false)
      }
    }
    await this.fetchRemote()
    return this.view(true)
  }

  async save(state: PlatformState, expectedVersion: number): Promise<boolean> {
    await this.flush()
    const text = JSON.stringify(state)
    const reply = await this.call({ action: 'stateSave', expectedVersion, state: text })
    if (!reply.saved) {
      this.known = null
      return false
    }
    this.remoteVersion = Number(reply.version ?? expectedVersion + 1)
    this.known = { version: this.remoteVersion, text, at: Date.now() }
    return true
  }

  commit(state: PlatformState, baseVersion: number, replay: Replay): boolean {
    if ((this.known?.version ?? 0) !== baseVersion) return false
    this.known = { version: baseVersion + 1, text: JSON.stringify(state), at: Date.now() }
    this.pending.push(replay)
    const task = this.flush()
    this.defer?.(task)
    return true
  }

  private flush(): Promise<void> {
    if (!this.pending.length) return this.flushing ?? Promise.resolve()
    if (!this.flushing) {
      this.flushing = this.sendPending().finally(() => {
        this.flushing = null
      })
    }
    return this.flushing
  }

  private async sendPending() {
    let failures = 0
    while (this.pending.length && this.known) {
      const count = this.pending.length
      const text = this.known.text
      try {
        const reply = await this.call({
          action: 'stateSave',
          expectedVersion: this.remoteVersion,
          state: text ?? '',
        })
        const version = Number(reply.version ?? 0)
        if (reply.saved) {
          this.remoteVersion = version
          this.pending.splice(0, count)
          if (!this.pending.length) this.known = { version, text, at: Date.now() }
          continue
        }
        // Une autre instance a écrit : repartir de son état et rejouer nos actions.
        const remote = reply.state === undefined ? await this.call({ action: 'stateGet' }) : reply
        let base = remote.state ? (JSON.parse(remote.state) as PlatformState) : null
        for (const step of this.pending) base = step(base)
        this.remoteVersion = Number(remote.version ?? version)
        this.known = {
          version: this.remoteVersion + this.pending.length,
          text: base ? JSON.stringify(base) : null,
          at: Date.now(),
        }
      } catch (error) {
        failures += 1
        console.error('[avantmoi] enregistrement Sheet', error)
        if (failures >= SAVE_RETRIES) {
          this.pending = []
          this.known = null
          return
        }
        await new Promise((r) => setTimeout(r, 500 * failures))
      }
    }
  }
}

/** `AVANTMOI_SHEET_SECRET` protège la lecture et l’écriture de la file dans la Sheet. */
export function sheetStoreFromEnv(defer?: (task: Promise<unknown>) => void): SheetStore | null {
  const url = sheetsUrlFromEnv()
  const secret = process.env.AVANTMOI_SHEET_SECRET?.trim()
  if (!url || !secret) return null
  return new SheetStore(url, secret, defer)
}
