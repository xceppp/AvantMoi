import { useEffect, useState } from 'react'
import { formatCountdown } from '../logic/time'
import type { WaitEstimate } from '../types'

/** Compte à rebours réel (temps wall-clock) basé sur l’estimation. */
export function WaitTimer({
  estimate,
  anchorAt,
  maxMinutes,
  active,
}: {
  estimate: WaitEstimate
  anchorAt: number
  maxMinutes: number
  active: boolean
}) {
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    if (!active) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [active, anchorAt, maxMinutes])

  if (!active || estimate.canComeNow || maxMinutes <= 0) {
    return (
      <div className="wait-timer now">
        <div className="wait-timer-label">Temps estimé</div>
        <div className="wait-timer-digits">Maintenant</div>
      </div>
    )
  }

  const endsAt = anchorAt + maxMinutes * 60_000
  const remainingMs = Math.max(0, endsAt - now)
  const remainingMinutes = Math.ceil(remainingMs / 60_000)

  return (
    <div className={`wait-timer ${remainingMinutes <= 10 ? 'soon' : ''}`}>
      <div className="wait-timer-label">Temps restant estimé</div>
      <div className="wait-timer-digits">{formatCountdown(remainingMs)}</div>
      <div className="wait-timer-sub">
        Fourchette {estimate.minMinutes}–{estimate.maxMinutes} min
        {remainingMs === 0
          ? ' · estimation atteinte, en attente de l’appel'
          : remainingMinutes <= 10
            ? ' · bientôt votre tour'
            : ''}
      </div>
    </div>
  )
}
