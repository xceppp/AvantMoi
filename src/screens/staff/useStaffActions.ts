import { useCallback, useState } from 'react'
import { usePlatform } from '../../platform/client/PlatformProvider'
import { errorMessage } from '../../platform/client/transport'

export interface Feedback {
  tone: 'ok' | 'error'
  text: string
}

/** Une action à la fois : le bouton reste bloqué jusqu’à la réponse du serveur. */
export function useStaffActions(token: string, refresh: () => Promise<void>) {
  const { transport } = usePlatform()
  const [pending, setPending] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  const run = useCallback(
    async <T,>(
      op: string,
      args: Record<string, unknown> = {},
      success?: string | ((data: T) => string),
    ): Promise<T | null> => {
      if (pending) return null
      setPending(op)
      setFeedback(null)
      try {
        const data = await transport.call<T>(op, args, { token })
        if (success) {
          setFeedback({
            tone: 'ok',
            text: typeof success === 'function' ? success(data) : success,
          })
        }
        await refresh()
        return data
      } catch (err) {
        setFeedback({ tone: 'error', text: errorMessage(err) })
        await refresh()
        return null
      } finally {
        setPending(null)
      }
    },
    [pending, refresh, token, transport],
  )

  return { run, pending, feedback, setFeedback }
}
