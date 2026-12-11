import { PlatformError, READ_ONLY_OPS, runOp, sweep, testAccessView } from '../ops.js'
import type { Auth } from '../ops.js'
import { createLiveSeed } from '../seed.js'
import type { PlatformState } from '../types.js'
import { buildSheetSync, postToSheet, sheetSnapshot } from './sheets.js'

export interface Loaded {
  state: PlatformState | null
  version: number
}

/** Stockage partagé : `save` échoue si quelqu’un a écrit entre-temps. */
export interface StateStore {
  /** `fresh` : ignorer un éventuel cache de lecture (avant une écriture). */
  load(fresh?: boolean): Promise<Loaded>
  save(state: PlatformState, expectedVersion: number): Promise<boolean>
}

export interface ApiResponse {
  status: number
  body: unknown
}

const MAX_ATTEMPTS = 8

export function testAccessFromEnv() {
  return process.env.AVANTMOI_TEST_ACCESS !== 'off'
}


export interface ApiHooks {
  sheetsUrl?: string | null
  /** Accès test : clés de borne, numéros du personnel et codes d’arrivée préremplis. */
  testAccess?: boolean
  /** Garde la fonction en vie pour une tâche lancée après la réponse (Vercel `waitUntil`). */
  defer?: (task: Promise<unknown>) => void
}

export async function handleApi(
  store: StateStore | null,
  payload: unknown,
  auth: Auth,
  hooks: ApiHooks = {},
): Promise<ApiResponse> {
  if (!store) {
    return {
      status: 503,
      body: {
        ok: false,
        code: 'not_configured',
        message:
          'La file partagée n’est pas encore branchée : ajoutez AVANTMOI_SHEET_SECRET sur le serveur.',
      },
    }
  }
  const req = (payload ?? {}) as { op?: unknown; args?: unknown }
  if (typeof req.op !== 'string') {
    return { status: 400, body: { ok: false, code: 'invalid', message: 'Requête invalide.' } }
  }
  const args =
    req.args && typeof req.args === 'object' ? (req.args as Record<string, unknown>) : {}

  if (req.op === 'test.access') {
    if (!hooks.testAccess) return { status: 200, body: { ok: true, data: { enabled: false } } }
    const loaded = await store.load()
    if (loaded.state && (loaded.state.sheetFilled || !hooks.sheetsUrl)) {
      sweep(loaded.state, Date.now())
      return { status: 200, body: { ok: true, data: testAccessView(loaded.state) } }
    }
  }

  const readOnly = READ_ONLY_OPS.has(req.op) || req.op === 'test.access'
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const loaded = await store.load(!readOnly || attempt > 0)
    const state = loaded.state ?? createLiveSeed()
    const now = Date.now()
    // Première fois : tout recopier dans les onglets lisibles, pas seulement la différence.
    const fill = Boolean(hooks.sheetsUrl) && !state.sheetFilled
    if (fill) state.sheetFilled = true
    const before = hooks.sheetsUrl ? sheetSnapshot(fill ? null : loaded.state) : null
    const swept = sweep(state, now)
    try {
      const result =
        req.op === 'test.access'
          ? { data: testAccessView(state), changed: false }
          : runOp(state, { op: req.op, args, auth }, { now, enforceHours: true })
      const mustSave = result.changed || swept || fill || loaded.state === null
      if (mustSave) {
        const saved = await store.save(state, loaded.version)
        if (!saved) {
          if (readOnly) {
            return { status: 200, body: { ok: true, data: result.data } }
          }
          await new Promise((r) => setTimeout(r, 20 + Math.random() * 60))
          continue
        }
        if (before && hooks.sheetsUrl) {
          const sync = buildSheetSync(before, state, req.op, args, auth, now)
          if (sync) {
            const task = postToSheet(hooks.sheetsUrl, sync)
            hooks.defer?.(task)
          }
        }
      }
      return { status: 200, body: { ok: true, data: result.data } }
    } catch (error) {
      if (error instanceof PlatformError) {
        return {
          status: error.status,
          body: { ok: false, code: error.code, message: error.message },
        }
      }
      throw error
    }
  }
  return {
    status: 503,
    body: { ok: false, code: 'busy', message: 'Serveur occupé, réessayez.' },
  }
}
