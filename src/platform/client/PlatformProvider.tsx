import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Auth } from '../ops'
import {
  HttpTransport,
  LocalTransport,
  PlatformClientError,
  type Transport,
} from './transport'

export type PlatformMode = 'live' | 'demo'

interface PlatformContextValue {
  mode: PlatformMode
  transport: Transport
  /** Préfixe des clés de stockage local (démo séparée du réel). */
  storagePrefix: string
}

const PlatformContext = createContext<PlatformContextValue | null>(null)

let demoTransport: LocalTransport | null = null
let liveTransport: HttpTransport | null = null

export function getDemoTransport() {
  demoTransport ??= new LocalTransport()
  return demoTransport
}

export function PlatformProvider({
  mode,
  children,
}: {
  mode: PlatformMode
  children: ReactNode
}) {
  const value = useMemo<PlatformContextValue>(() => {
    if (mode === 'demo') {
      return { mode, transport: getDemoTransport(), storagePrefix: 'avantmoi-demo-' }
    }
    liveTransport ??= new HttpTransport()
    return { mode, transport: liveTransport, storagePrefix: 'avantmoi-' }
  }, [mode])
  return <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>
}

export function usePlatform() {
  const ctx = useContext(PlatformContext)
  if (!ctx) throw new Error('PlatformProvider manquant')
  return ctx
}

export interface QueryState<T> {
  data: T | null
  error: PlatformClientError | null
  loading: boolean
  updatedAt: number | null
  refresh: () => Promise<void>
}

const QUERY_CACHE = 'avantmoi-q:'
const memoryCache = new Map<string, unknown>()

function readCached<T>(key: string | null): T | null {
  if (!key) return null
  if (memoryCache.has(key)) return memoryCache.get(key) as T
  try {
    const raw = sessionStorage.getItem(QUERY_CACHE + key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeCached(key: string, value: unknown) {
  memoryCache.set(key, value)
  try {
    sessionStorage.setItem(QUERY_CACHE + key, JSON.stringify(value))
  } catch {
    /* stockage plein : la mémoire suffit */
  }
}

/**
 * Lecture régulière du serveur. Les données précédentes restent affichées
 * pendant une coupure, avec l’erreur à côté. Un écran déjà vu s’affiche tout
 * de suite avec sa dernière copie, puis se met à jour.
 */
export function usePlatformQuery<T>(
  op: string,
  args: Record<string, unknown> | null,
  options: { auth?: Auth; intervalMs?: number } = {},
): QueryState<T> {
  const { transport } = usePlatform()
  const argsKey = args === null ? null : JSON.stringify(args)
  const authKey = JSON.stringify(options.auth ?? {})
  const cacheKey =
    argsKey === null || transport.kind === 'local' ? null : `${op}|${argsKey}|${authKey}`
  const [data, setData] = useState<T | null>(() => readCached<T>(cacheKey))
  const [error, setError] = useState<PlatformClientError | null>(null)
  const [loading, setLoading] = useState(args !== null && data === null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const seq = useRef(0)
  const retry = useRef<number | undefined>(undefined)
  const interval = options.intervalMs ?? (transport.kind === 'local' ? 4000 : 3000)

  const refresh = useCallback(async () => {
    if (argsKey === null) return
    window.clearTimeout(retry.current)
    const mine = ++seq.current
    try {
      const result = await transport.call<T>(op, JSON.parse(argsKey), JSON.parse(authKey))
      if (mine !== seq.current) return
      if (cacheKey) writeCached(cacheKey, result)
      setData(result)
      setError(null)
      setUpdatedAt(Date.now())
    } catch (err) {
      if (mine !== seq.current) return
      setError(
        err instanceof PlatformClientError
          ? err
          : new PlatformClientError('server', 'Erreur inattendue.'),
      )
      // Serveur ou Sheet en train de se réveiller : ne pas attendre un long intervalle.
      if (interval > 3000) retry.current = window.setTimeout(() => void refresh(), 3000)
    } finally {
      if (mine === seq.current) setLoading(false)
    }
  }, [argsKey, authKey, cacheKey, interval, op, transport])

  useEffect(() => {
    if (argsKey === null) {
      setData(null)
      setLoading(false)
      return
    }
    const cached = readCached<T>(cacheKey)
    setData(cached)
    setLoading(cached === null)
    void refresh()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, interval)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)
    const unsubscribe = transport.subscribe(() => void refresh())
    return () => {
      window.clearInterval(timer)
      window.clearTimeout(retry.current)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onVisible)
      unsubscribe()
    }
  }, [argsKey, cacheKey, interval, refresh, transport])

  return { data, error, loading, updatedAt, refresh }
}

const LOCAL_STORAGE_EVENT = 'avantmoi-stored-value'

/** Valeur persistée dans localStorage, avec le préfixe du mode. */
export function useStoredValue<T>(name: string | null) {
  const { storagePrefix } = usePlatform()
  const key = name ? `${storagePrefix}${name}` : null
  const read = useCallback((): T | null => {
    if (!key) return null
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : null
    } catch {
      return null
    }
  }, [key])
  const [value, setValue] = useState<T | null>(read)

  useEffect(() => {
    setValue(read())
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) setValue(read())
    }
    const onLocal = (event: Event) => {
      if ((event as CustomEvent<string>).detail === key) setValue(read())
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener(LOCAL_STORAGE_EVENT, onLocal)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener(LOCAL_STORAGE_EVENT, onLocal)
    }
  }, [key, read])

  const save = useCallback(
    (next: T | null) => {
      if (!key) return
      if (next === null) localStorage.removeItem(key)
      else localStorage.setItem(key, JSON.stringify(next))
      setValue(next)
      window.dispatchEvent(new CustomEvent(LOCAL_STORAGE_EVENT, { detail: key }))
    },
    [key],
  )
  return [value, save] as const
}

export function newIdemKey() {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}
