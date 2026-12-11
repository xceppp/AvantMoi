import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { createPortal } from 'react-dom'
import { useStoredValue } from '../platform/client/PlatformProvider'

export interface GuideStep {
  /** Sélecteur CSS de l’élément pointé ; sans cible, la bulle s’affiche au centre. */
  target?: string
  title: string
  text: string
}

const REPLAY_EVENT = 'avantmoi:guide-replay'
const TARGET_WAIT_MS = 3000
const TIP_WIDTH = 320
const GAP = 14

/** Relance un guide déjà vu (lien « Revoir le guide »). */
export function replayGuide(id: string) {
  window.dispatchEvent(new CustomEvent(REPLAY_EVENT, { detail: id }))
}

interface Box {
  top: number
  left: number
  width: number
  height: number
}

function findTarget(selector?: string): HTMLElement | null {
  if (!selector) return null
  const node = document.querySelector<HTMLElement>(selector)
  if (!node) return null
  const box = node.getBoundingClientRect()
  return box.width > 0 && box.height > 0 ? node : null
}

function measure(node: HTMLElement): Box {
  const box = node.getBoundingClientRect()
  const pad = 6
  return {
    top: box.top - pad,
    left: box.left - pad,
    width: box.width + pad * 2,
    height: box.height + pad * 2,
  }
}

export function GuideTour({
  id,
  steps,
  delayMs = 700,
}: {
  id: string
  steps: GuideStep[]
  delayMs?: number
}) {
  const [seen, setSeen] = useStoredValue<boolean>(`guide:${id}`)
  const [off, setOff] = useStoredValue<boolean>('guide:off')
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)
  const [box, setBox] = useState<Box | null>(null)
  const [ready, setReady] = useState(false)
  const nodeRef = useRef<HTMLElement | null>(null)
  const tipRef = useRef<HTMLDivElement | null>(null)
  const [tipHeight, setTipHeight] = useState(180)

  useEffect(() => {
    if (seen || off || open) return
    const timer = window.setTimeout(() => {
      setIndex(0)
      setOpen(true)
    }, delayMs)
    return () => window.clearTimeout(timer)
  }, [delayMs, off, open, seen])

  useEffect(() => {
    const onReplay = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== id) return
      setOff(null)
      setIndex(0)
      setOpen(true)
    }
    window.addEventListener(REPLAY_EVENT, onReplay)
    return () => window.removeEventListener(REPLAY_EVENT, onReplay)
  }, [id, setOff])

  const step = open ? steps[index] : undefined
  const target = step?.target

  useEffect(() => {
    if (!open) return
    setReady(false)
    setBox(null)
    nodeRef.current = null
    if (!target) {
      setReady(true)
      return
    }
    const started = Date.now()
    let timer = 0
    const look = () => {
      const node = findTarget(target)
      if (node) {
        nodeRef.current = node
        node.scrollIntoView({ block: 'center', behavior: 'smooth' })
        timer = window.setTimeout(() => {
          setBox(measure(node))
          setReady(true)
        }, 350)
        return
      }
      if (Date.now() - started > TARGET_WAIT_MS) {
        setReady(true)
        return
      }
      timer = window.setTimeout(look, 150)
    }
    look()
    return () => window.clearTimeout(timer)
  }, [open, index, target])

  useEffect(() => {
    if (!open) return
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (nodeRef.current?.isConnected) setBox(measure(nodeRef.current))
      })
    }
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open])

  useLayoutEffect(() => {
    if (tipRef.current) setTipHeight(tipRef.current.offsetHeight)
  }, [index, ready, box])

  const finish = useCallback(() => {
    setOpen(false)
    setSeen(true)
  }, [setSeen])

  const skip = useCallback(() => {
    setOpen(false)
    setSeen(true)
    setOff(true)
  }, [setOff, setSeen])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') skip()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, skip])

  if (!open || !step) return null

  const last = index === steps.length - 1
  const vw = window.innerWidth
  const vh = window.innerHeight
  const width = Math.min(TIP_WIDTH, vw - 24)

  let tipStyle: CSSProperties
  let arrow: { side: 'top' | 'bottom'; left: number } | null = null
  if (box) {
    const centre = box.left + box.width / 2
    const left = Math.min(Math.max(12, centre - width / 2), vw - width - 12)
    const below = box.top + box.height + GAP
    const fitsBelow = below + tipHeight < vh - 8
    const top = fitsBelow ? below : Math.max(8, box.top - GAP - tipHeight)
    tipStyle = { top, left, width }
    arrow = {
      side: fitsBelow ? 'top' : 'bottom',
      left: Math.min(Math.max(18, centre - left), width - 18),
    }
  } else {
    tipStyle = { top: Math.max(12, (vh - tipHeight) / 2), left: (vw - width) / 2, width }
  }

  return createPortal(
    <div className="guide-layer" role="dialog" aria-modal="true" aria-label="Guide de l’application">
      <div className={`guide-blocker ${box ? '' : 'dim'}`} />
      {box && (
        <div
          className="guide-spot"
          style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
        />
      )}
      <div
        ref={tipRef}
        key={index}
        className={`guide-tip ${ready ? 'show' : ''}`}
        style={tipStyle}
      >
        {arrow && (
          <span className={`guide-arrow ${arrow.side}`} style={{ left: arrow.left }} />
        )}
        <div className="guide-tip-head">
          <span className="guide-count">
            {index + 1}/{steps.length}
          </span>
          <button type="button" className="guide-skip" onClick={skip}>
            Passer le guide
          </button>
        </div>
        <strong className="guide-title">{step.title}</strong>
        <p className="guide-text">{step.text}</p>
        <div className="guide-dots" aria-hidden="true">
          {steps.map((_, i) => (
            <span key={i} className={i === index ? 'on' : i < index ? 'done' : ''} />
          ))}
        </div>
        <div className="guide-actions">
          {index > 0 && (
            <button type="button" className="guide-back" onClick={() => setIndex(index - 1)}>
              Précédent
            </button>
          )}
          <button
            type="button"
            className="btn primary"
            onClick={() => (last ? finish() : setIndex(index + 1))}
          >
            {last ? 'C’est parti' : 'Suivant'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
