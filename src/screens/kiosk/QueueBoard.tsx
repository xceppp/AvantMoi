import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { STAFF_STATUS_LABEL, STAFF_STATUS_TONE } from '../../platform/client/labels'
import { boardOrder, ticketEta } from '../../platform/board'
import { estimateWait } from '../../platform/estimate'
import type { PublicSalon, PublicTicket } from '../../platform/types'

const BOARD_LIMIT = 8

function avatarHue(text: string) {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360
  return h
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="board-avatar" style={{ '--hue': avatarHue(name) } as CSSProperties}>
      {name.charAt(0).toUpperCase() || '?'}
    </span>
  )
}

/** Fait glisser les lignes vers leur nouvelle place quand la file bouge. */
function useFlip(keys: string) {
  const items = useRef(new Map<string, HTMLElement>())
  const tops = useRef(new Map<string, number>())

  useLayoutEffect(() => {
    const next = new Map<string, number>()
    for (const [key, node] of items.current) {
      const top = node.getBoundingClientRect().top
      next.set(key, top)
      const before = tops.current.get(key)
      if (before === undefined || Math.abs(before - top) < 1) continue
      node.animate(
        [{ transform: `translateY(${before - top}px)` }, { transform: 'translateY(0)' }],
        { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' },
      )
    }
    tops.current = next
  }, [keys])

  return (key: string) => (node: HTMLElement | null) => {
    if (node) items.current.set(key, node)
    else items.current.delete(key)
  }
}

export function QueueBoard({
  salon,
  highlight,
  now,
}: {
  salon: PublicSalon
  highlight: string | null
  now: number
}) {
  const staffName = (id: string | null) => salon.staff.find((s) => s.id === id)?.name ?? ''
  const serviceName = (id: string) => salon.services.find((s) => s.id === id)?.name ?? ''
  const { chair, ranked, onTheWay } = boardOrder(salon.queue)
  const waitingCount = ranked.length + onTheWay.length

  const firstService = salon.services.find((s) => s.mode !== 'appointment')
  const newcomer = firstService
    ? estimateWait(salon, { serviceId: firstService.id, preference: 'first', staffId: null }, now)
    : null

  const eta = (t: PublicTicket) => ticketEta(salon, t, now)

  const shown = ranked.slice(0, BOARD_LIMIT)
  const shownRemote = onTheWay.slice(0, Math.max(0, BOARD_LIMIT - shown.length))
  const hidden = waitingCount - shown.length - shownRemote.length
  const flip = useFlip([...chair, ...shown, ...shownRemote].map((t) => `${t.ref}:${t.status}`).join('|'))

  const who = (t: PublicTicket) => t.alias || `Ticket ${t.ref}`

  return (
    <section className="kiosk-board" aria-label="File d’attente" aria-live="polite">
      <div className="kiosk-board-head">
        <h2>File d’attente</h2>
        <span className="board-live">
          <i aria-hidden="true" />
          En direct
        </span>
      </div>

      <div className="board-stats">
        <div>
          <strong key={waitingCount}>{waitingCount}</strong>
          <span>en attente</span>
        </div>
        <div>
          <strong key={chair.length}>{chair.length}</strong>
          <span>au fauteuil</span>
        </div>
        <div>
          <strong>
            {!newcomer || !newcomer.available
              ? '—'
              : newcomer.now
                ? '0'
                : `~${newcomer.minMinutes}`}
          </strong>
          <span>min pour un nouveau client</span>
        </div>
      </div>

      {chair.length > 0 && (
        <div className="board-chair">
          {chair.map((t) => (
            <div
              key={t.ref}
              ref={flip(t.ref)}
              className={`board-chair-row ${t.status}${t.ref === highlight ? ' fresh' : ''}`}
            >
              <Avatar name={who(t)} />
              <span className="board-who">
                <b>{who(t)}</b>
                <small>
                  <strong className="board-ref">{t.ref}</strong> · {serviceName(t.serviceId)}
                </small>
              </span>
              <span className="board-chair-tag">
                {t.status === 'called' ? 'Appelé' : 'En cours'}
                <small>→ {staffName(t.assignedStaffId)}</small>
              </span>
            </div>
          ))}
        </div>
      )}

      {waitingCount === 0 ? (
        <p className="kiosk-board-empty">Personne n’attend : vous serez servi tout de suite.</p>
      ) : (
        <ol className="kiosk-board-list">
          {shown.map((t, i) => (
            <li
              key={t.ref}
              ref={flip(t.ref)}
              className={`kiosk-board-row waiting rank-${i + 1}${t.ref === highlight ? ' fresh' : ''}`}
            >
              <span className="board-rank">{i + 1}</span>
              <Avatar name={who(t)} />
              <span className="board-who">
                <b>{who(t)}</b>
                <small>
                  <strong className="board-ref">{t.ref}</strong> · {serviceName(t.serviceId)}
                  {t.preference === 'staff' ? ` · avec ${staffName(t.preferredStaffId)}` : ''}
                </small>
              </span>
              <span className="board-eta">{i === 0 ? 'Prochain' : eta(t)}</span>
            </li>
          ))}
          {shownRemote.length > 0 && (
            <li className="board-divider" aria-hidden="true">
              Réservé en ligne · pas encore arrivé
            </li>
          )}
          {shownRemote.map((t) => (
            <li
              key={t.ref}
              ref={flip(t.ref)}
              className={`kiosk-board-row waiting remote${t.ref === highlight ? ' fresh' : ''}`}
            >
              <span className="board-rank">·</span>
              <Avatar name={who(t)} />
              <span className="board-who">
                <b>{who(t)}</b>
                <small>
                  <strong className="board-ref">{t.ref}</strong> · {serviceName(t.serviceId)}
                </small>
              </span>
              <span className="board-eta">En chemin</span>
            </li>
          ))}
        </ol>
      )}
      {hidden > 0 && <p className="kiosk-board-more">+ {hidden} autres tickets</p>}

      <div className="kiosk-staff">
        {salon.staff.map((s) => (
          <span key={s.id} className={`status-pill ${STAFF_STATUS_TONE[s.status]}`}>
            {s.name} · {STAFF_STATUS_LABEL[s.status]}
          </span>
        ))}
      </div>
    </section>
  )
}
