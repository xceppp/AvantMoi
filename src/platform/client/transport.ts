import { PlatformError, READ_ONLY_OPS, runOp, sweep, testAccessView } from '../ops'
import type { Auth } from '../ops'
import { createDemoSeed } from '../seed'
import type { PlatformState } from '../types'

export class PlatformClientError extends Error {
  code: string
  offline: boolean
  constructor(code: string, message: string, offline = false) {
    super(message)
    this.code = code
    this.offline = offline
  }
}

export interface Transport {
  kind: 'http' | 'local'
  call<T>(op: string, args?: Record<string, unknown>, auth?: Auth): Promise<T>
  /** Prévient quand l’état change ailleurs (démo : autres onglets). */
  subscribe(listener: () => void): () => void
}

const OFFLINE_MESSAGE =
  'Connexion au serveur impossible. Vérifiez internet puis réessayez.'

export class HttpTransport implements Transport {
  kind = 'http' as const
  private url: string
  private listeners = new Set<() => void>()
  /** Écriture la plus récente déjà vue : le serveur ne répond pas avec plus ancien. */
  private seenAt = 0

  constructor(url = '/api/platform') {
    this.url = url
  }

  async call<T>(op: string, args: Record<string, unknown> = {}, auth: Auth = {}) {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 25_000)
    const minAt = this.seenAt
    let res: Response
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (auth.token) headers.Authorization = `Bearer ${auth.token}`
      if (auth.kioskKey) headers['X-Kiosk-Key'] = auth.kioskKey
      res = await fetch(this.url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ op, args, minAt }),
        signal: controller.signal,
        cache: 'no-store',
      })
    } catch {
      throw new PlatformClientError('offline', OFFLINE_MESSAGE, true)
    } finally {
      window.clearTimeout(timer)
    }
    let body: { ok?: boolean; data?: T; code?: string; message?: string; at?: number }
    try {
      body = await res.json()
    } catch {
      throw new PlatformClientError('server', OFFLINE_MESSAGE, true)
    }
    if (typeof body.at === 'number') {
      // Plus ancien que demandé : le serveur n’a pas pu rattraper (Sheet remise à zéro…), on s’aligne.
      this.seenAt = body.at < minAt ? body.at : Math.max(this.seenAt, body.at)
    }
    if (!body.ok) {
      throw new PlatformClientError(
        body.code ?? 'server',
        body.message ?? 'Erreur du serveur.',
        res.status >= 500,
      )
    }
    // Une action vient de changer la file : tous les écrans relisent sans attendre leur tour.
    if (!READ_ONLY_OPS.has(op) && op !== 'test.access') {
      queueMicrotask(() => {
        for (const listener of this.listeners) listener()
      })
    }
    return body.data as T
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
}

export const DEMO_PLATFORM_KEY = 'avantmoi-demo-platform-v1'
const CHANNEL = 'avantmoi-demo-platform'

/** Démonstration : le même moteur, dans ce navigateur seulement. */
export class LocalTransport implements Transport {
  kind = 'local' as const
  private listeners = new Set<() => void>()
  private channel: BroadcastChannel | null =
    typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL) : null

  constructor() {
    this.channel?.addEventListener('message', () => this.emit())
    window.addEventListener('storage', (event) => {
      if (event.key === DEMO_PLATFORM_KEY) this.emit()
    })
  }

  private emit() {
    for (const listener of this.listeners) listener()
  }

  private load(): PlatformState {
    const raw = localStorage.getItem(DEMO_PLATFORM_KEY)
    if (raw) {
      try {
        return JSON.parse(raw) as PlatformState
      } catch {
        /* état corrompu : on repart du scénario */
      }
    }
    const seed = createDemoSeed(Date.now())
    localStorage.setItem(DEMO_PLATFORM_KEY, JSON.stringify(seed))
    return seed
  }

  private run<T>(op: string, args: Record<string, unknown>, auth: Auth): T {
    const state = this.load()
    const now = Date.now()
    const swept = sweep(state, now)
    if (op === 'test.access') return testAccessView(state) as T
    try {
      const result = runOp(state, { op, args, auth }, { now, enforceHours: false })
      if (result.changed || swept) {
        localStorage.setItem(DEMO_PLATFORM_KEY, JSON.stringify(state))
        this.channel?.postMessage('changed')
        queueMicrotask(() => this.emit())
      }
      return JSON.parse(JSON.stringify(result.data)) as T
    } catch (error) {
      if (error instanceof PlatformError) {
        throw new PlatformClientError(error.code, error.message)
      }
      throw error
    }
  }

  async call<T>(op: string, args: Record<string, unknown> = {}, auth: Auth = {}) {
    const locks = (navigator as Navigator & { locks?: LockManager }).locks
    if (locks) {
      return locks.request(CHANNEL, () => this.run<T>(op, args, auth)) as Promise<T>
    }
    return this.run<T>(op, args, auth)
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  reset() {
    localStorage.removeItem(DEMO_PLATFORM_KEY)
    this.channel?.postMessage('changed')
    this.emit()
  }
}

export function errorMessage(error: unknown) {
  if (error instanceof PlatformClientError) return error.message
  return 'Une erreur est survenue. Réessayez.'
}
