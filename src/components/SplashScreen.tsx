import { useEffect, useState } from 'react'

const FILL_MS = 1100
const EXIT_MS = 300
const SESSION_KEY = 'avantmoi-splash-seen'

type Phase = 'fill' | 'exit' | 'done'

export function SplashScreen({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<Phase>('fill')

  useEffect(() => {
    const fillTimer = window.setTimeout(() => setPhase('exit'), FILL_MS)
    return () => window.clearTimeout(fillTimer)
  }, [])

  useEffect(() => {
    if (phase !== 'exit') return
    const exitTimer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(SESSION_KEY, '1')
      } catch {
        /* ignore */
      }
      setPhase('done')
      onDone()
    }, EXIT_MS)
    return () => window.clearTimeout(exitTimer)
  }, [phase, onDone])

  if (phase === 'done') return null

  return (
    <div
      className={`splash-screen${phase === 'exit' ? ' is-exiting' : ''}`}
      role="presentation"
      aria-hidden
    >
      <div className="splash-logo-wrap">
        <img
          className="splash-logo splash-logo-base"
          src="/logo-avantmoi.png"
          alt=""
          draggable={false}
        />
        <img
          className="splash-logo splash-logo-fill"
          src="/logo-avantmoi.png"
          alt=""
          draggable={false}
        />
      </div>
      <p className="splash-signature">
        Made by <strong>ROYAL AMINE</strong>
      </p>
    </div>
  )
}

export function shouldShowSplash(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) !== '1'
  } catch {
    return true
  }
}
