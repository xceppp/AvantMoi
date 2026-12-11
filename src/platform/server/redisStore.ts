import type { PlatformState } from '../types.js'
import type { Loaded, StateStore } from './handler.js'

const STATE_KEY = 'avantmoi:platform:state'
const VERSION_KEY = 'avantmoi:platform:version'

/** Écrit seulement si la version n’a pas bougé depuis la lecture. */
const COMPARE_AND_SET = `
local current = redis.call('GET', KEYS[1]) or '0'
if current ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2])
redis.call('SET', KEYS[2], ARGV[3])
return 1
`

/** Redis via l’API REST d’Upstash (intégration Vercel « Upstash for Redis »). */
export class RedisStore implements StateStore {
  private url: string
  private token: string

  constructor(url: string, token: string) {
    this.url = url.replace(/\/$/, '')
    this.token = token
  }

  private async command(args: (string | number)[]): Promise<unknown> {
    const res = await fetch(this.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    })
    const json = (await res.json()) as { result?: unknown; error?: string }
    if (!res.ok || json.error) {
      throw new Error(`Redis: ${json.error ?? res.status}`)
    }
    return json.result
  }

  async load(): Promise<Loaded> {
    const result = (await this.command(['MGET', VERSION_KEY, STATE_KEY])) as [
      string | null,
      string | null,
    ]
    const [version, state] = result
    return {
      version: version ? Number(version) : 0,
      state: state ? (JSON.parse(state) as PlatformState) : null,
    }
  }

  async save(state: PlatformState, expectedVersion: number): Promise<boolean> {
    const result = await this.command([
      'EVAL',
      COMPARE_AND_SET,
      2,
      VERSION_KEY,
      STATE_KEY,
      String(expectedVersion),
      String(expectedVersion + 1),
      JSON.stringify(state),
    ])
    return Number(result) === 1
  }
}

export function redisStoreFromEnv(): RedisStore | null {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN
  if (!url || !token) return null
  return new RedisStore(url, token)
}
