import { PlatformError, READ_ONLY_OPS, runOp, sweep, testAccessView, withRandomTape } from '../ops.js'
import type { Auth } from '../ops.js'
import { createLiveSeed } from '../seed.js'
import type { PlatformState } from '../types.js'
import { buildSheetSync, postToSheet, sheetSnapshot } from './sheets.js'

export interface Loaded {
  state: PlatformState | null
  version: number
  /** L’état vient d’être relu à la source (pas une copie en mémoire). */
  fresh?: boolean
}

/** Rejoue une action sur un état plus récent (écriture différée en conflit). */
export type Replay = (base: PlatformState | null) => PlatformState

/** Stockage partagé : `save` échoue si quelqu’un a écrit entre-temps. */
export interface StateStore {
  /** `fresh` : ignorer un éventuel cache de lecture. */
  load(fresh?: boolean): Promise<Loaded>
  save(state: PlatformState, expectedVersion: number): Promise<boolean>
  /**
   * Écriture différée : l’état est retenu tout de suite et enregistré en arrière-plan.
   * false si un autre appel a écrit depuis `baseVersion` (recommencer).
   */
  commit?(state: PlatformState, baseVersion: number, replay: Replay): boolean
}

export interface ApiResponse {
  status: number
  body: unknown
}

const MAX_ATTEMPTS = 8
/** Relectures de la Sheet en attendant l’écriture d’une autre instance déjà vue par le client. */
const CATCH_UP_READS = 3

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

function errorResponse(error: PlatformError, at: number): ApiResponse {
  return {
    status: error.status,
    body: { ok: false, code: error.code, message: error.message, at },
  }
}

/**
 * Le client a déjà vu un état plus récent (écrit par une autre instance, encore en
 * route vers la Sheet) : relire la Sheet jusqu’à le rattraper.
 */
async function catchUp(store: StateStore, loaded: Loaded, minAt: number): Promise<Loaded> {
  let current = loaded
  for (let read = 0; read < CATCH_UP_READS; read += 1) {
    if ((current.state?.updatedAt ?? 0) >= minAt) return current
    if (read > 0 || current.fresh) await new Promise((r) => setTimeout(r, 400))
    current = await store.load(true)
  }
  return current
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
  const req = (payload ?? {}) as { op?: unknown; args?: unknown; minAt?: unknown }
  if (typeof req.op !== 'string') {
    return { status: 400, body: { ok: false, code: 'invalid', message: 'Requête invalide.' } }
  }
  const op = req.op
  const minAt = typeof req.minAt === 'number' && Number.isFinite(req.minAt) ? req.minAt : 0
  const args =
    req.args && typeof req.args === 'object' ? (req.args as Record<string, unknown>) : {}

  if (op === 'test.access' && !hooks.testAccess) {
    return { status: 200, body: { ok: true, data: { enabled: false } } }
  }

  const readOnly = READ_ONLY_OPS.has(op) || op === 'test.access'
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    let loaded = await store.load(store.commit ? attempt > 1 : !readOnly || attempt > 0)
    if (minAt && attempt === 0) loaded = await catchUp(store, loaded, minAt)
    const state = loaded.state ?? createLiveSeed()
    const now = Date.now()
    // Première fois : tout recopier dans les onglets lisibles, pas seulement la différence.
    const fill = Boolean(hooks.sheetsUrl) && !state.sheetFilled
    const before = hooks.sheetsUrl ? sheetSnapshot(fill ? null : loaded.state) : null
    const tape: string[] = []
    const apply = (target: PlatformState) =>
      withRandomTape(tape, () => {
        if (fill) target.sheetFilled = true
        const swept = sweep(target, now)
        const result =
          op === 'test.access'
            ? { data: testAccessView(target), changed: false }
            : runOp(target, { op, args, auth }, { now, enforceHours: true })
        if (result.changed || swept || fill) {
          target.updatedAt = Math.max(now, (target.updatedAt ?? 0) + 1)
        }
        return { ...result, swept }
      })

    let result: ReturnType<typeof apply>
    try {
      result = apply(state)
    } catch (error) {
      if (!(error instanceof PlatformError)) throw error
      // Refus calculé sur une copie en mémoire : vérifier sur l’état à jour avant de répondre.
      if (store.commit && !loaded.fresh && attempt < 2) {
        attempt = 1
        continue
      }
      return errorResponse(error, state.updatedAt ?? 0)
    }

    const mustSave = result.changed || result.swept || fill || loaded.state === null
    if (mustSave) {
      if (store.commit) {
        const replay: Replay = (base) => {
          const target = base ?? createLiveSeed()
          try {
            apply(target)
          } catch {
            /* l’action ne s’applique plus à l’état le plus récent */
          }
          return target
        }
        if (!store.commit(state, loaded.version, replay)) continue
      } else {
        const saved = await store.save(state, loaded.version)
        if (!saved) {
          if (readOnly) return { status: 200, body: { ok: true, data: result.data } }
          await new Promise((r) => setTimeout(r, 20 + Math.random() * 60))
          continue
        }
      }
      if (before && hooks.sheetsUrl) {
        const sync = buildSheetSync(before, state, op, args, auth, now)
        if (sync) {
          const task = postToSheet(hooks.sheetsUrl, sync)
          hooks.defer?.(task)
        }
      }
    }
    return { status: 200, body: { ok: true, data: result.data, at: state.updatedAt ?? 0 } }
  }
  return {
    status: 503,
    body: { ok: false, code: 'busy', message: 'Serveur occupé, réessayez.' },
  }
}
