import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import {
  newIdemKey,
  usePlatform,
  usePlatformQuery,
  useStoredValue,
} from '../../platform/client/PlatformProvider'
import { PlatformClientError, errorMessage } from '../../platform/client/transport'
import { StepGlyph, StepHero, StepTrail, type TrailStep } from '../../components/StepTrail'
import { useSalonTheme } from '../../platform/client/salonTheme'
import { testFirstName, useTestAccess } from '../../platform/client/testAccess'
import { estimateWait, formatRange } from '../../platform/estimate'
import type {
  PublicSalon,
  TicketPreference,
  TicketStatus,
  WaitEstimate,
} from '../../platform/types'
import { QrScan, canScanQr } from './QrScan'
import { QueueBoard } from './QueueBoard'

interface KioskTicket {
  ref: string
  firstName: string
  status: TicketStatus
  estimate: WaitEstimate
}

type Step =
  | { name: 'welcome' }
  | { name: 'service' }
  | { name: 'staff'; serviceId: string }
  | { name: 'confirm'; serviceId: string; preference: TicketPreference; staffId: string | null }
  | { name: 'checkin' }
  | { name: 'scan' }
  | { name: 'done'; flow: 'walkin' | 'checkin'; title: string; ticket: KioskTicket; at: number }
  | { name: 'refused'; message: string }

const IDLE_MS = 60_000
const RESULT_MS = 15_000
/** Le ticket reste affiché le temps de noter le numéro, puis la borne revient à l’accueil. */
const DONE_MS = 8_000
/** Le dernier ticket reste surligné dans la file de l’accueil. */
const HIGHLIGHT_MS = 90_000

const WALKIN_STEPS: TrailStep[] = [
  { label: 'Service', icon: 'scissors' },
  { label: 'Coiffeur', icon: 'person' },
  { label: 'Prénom', icon: 'name' },
  { label: 'Ticket', icon: 'ticket' },
]

const CHECKIN_STEPS: TrailStep[] = [
  { label: 'Mon code', icon: 'code' },
  { label: 'Arrivée validée', icon: 'check' },
]

function peopleLine(n: number) {
  return n === 0 ? 'Personne devant vous' : `${n} personne${n > 1 ? 's' : ''} devant vous`
}

function waitLine(e: WaitEstimate) {
  if (!e.available) return 'Attente indisponible'
  if (e.now) return 'Vous allez être appelé'
  return `Attente estimée : ${e.minMinutes} à ${e.maxMinutes} min`
}

function KioskPairing({
  salonId,
  testKey,
  onPaired,
}: {
  salonId: string
  testKey: string | null
  onPaired: (key: string) => void
}) {
  const { transport } = usePlatform()
  const [key, setKey] = useState('')
  const [prefilled, setPrefilled] = useState(false)

  if (testKey && !prefilled) {
    setPrefilled(true)
    if (!key) setKey(testKey)
  }
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setPending(true)
    setError(null)
    try {
      await transport.call('kiosk.get', { salonId }, { kioskKey: key.trim() })
      onPaired(key.trim())
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="kiosk-center">
      <h1>Associer cette tablette</h1>
      <p className="kiosk-hint">
        {testKey
          ? 'Accès test : la clé est déjà remplie, touchez « Associer ».'
          : 'Le gérant trouve la clé dans son espace, onglet « Salon & borne ».'}
      </p>
      <form className="kiosk-pair" onSubmit={submit}>
        <input
          value={key}
          onChange={(e) => setKey(e.target.value)}
          inputMode="numeric"
          placeholder="Clé de la borne"
          aria-label="Clé de la borne"
          autoFocus={!testKey}
        />
        <button type="submit" className="kiosk-btn" disabled={pending || !key.trim()}>
          {pending ? 'Vérification…' : 'Associer'}
        </button>
      </form>
      {error && <p className="kiosk-error">{error}</p>}
    </div>
  )
}

function Keypad({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫']
  return (
    <div className="kiosk-keypad">
      {keys.map((k) => (
        <button
          key={k}
          type="button"
          className="kiosk-key"
          aria-label={k === 'C' ? 'Effacer tout' : k === '⌫' ? 'Effacer un chiffre' : k}
          onClick={() => {
            if (k === 'C') onChange('')
            else if (k === '⌫') onChange(value.slice(0, -1))
            else if (value.length < 6) onChange(value + k)
          }}
        >
          {k}
        </button>
      ))}
    </div>
  )
}

export function KioskApp({ chrome = null }: { chrome?: ReactNode }) {
  const { salonId = '' } = useParams()
  const { transport } = usePlatform()
  const [kioskKey, setKioskKey] = useStoredValue<string>(`kiosk-key:${salonId}`)
  const query = usePlatformQuery<PublicSalon>(
    'kiosk.get',
    kioskKey ? { salonId } : null,
    { auth: { kioskKey }, intervalMs: 3000 },
  )
  const [step, setStep] = useState<Step>({ name: 'welcome' })
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<PlatformClientError | null>(null)
  const [lastTicket, setLastTicket] = useState<{ ref: string; at: number } | null>(null)
  const [testNameFor, setTestNameFor] = useState<string | null>(null)
  const [clock, setClock] = useState(() => Date.now())
  const idemKey = useRef(newIdemKey())
  const lastActivity = useRef(Date.now())
  const scanHandler = useRef<(value: string) => void>(() => {})
  const onScan = useCallback((value: string) => scanHandler.current(value), [])

  const reset = useCallback(() => {
    setStep({ name: 'welcome' })
    setName('')
    setTestNameFor(null)
    setCode('')
    setError(null)
    idemKey.current = newIdemKey()
  }, [])

  useEffect(() => {
    if (query.error?.code === 'kiosk_auth') setKioskKey(null)
  }, [query.error, setKioskKey])

  const { refresh } = query
  useEffect(() => {
    if (step.name !== 'welcome') void refresh()
  }, [refresh, step])

  useEffect(() => {
    if (step.name !== 'done') return
    const timer = window.setInterval(() => {
      const t = Date.now()
      setClock(t)
      if (t - step.at >= DONE_MS) reset()
    }, 250)
    return () => window.clearInterval(timer)
  }, [reset, step])

  useEffect(() => {
    lastActivity.current = Date.now()
    if (step.name === 'welcome' || step.name === 'done') return
    const limit = step.name === 'refused' ? RESULT_MS : IDLE_MS
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivity.current > limit) reset()
    }, 1000)
    return () => window.clearInterval(timer)
  }, [reset, step])

  const salon = query.data
  const offline = Boolean(query.error?.offline)
  useSalonTheme(salon?.category)
  const testSalons = useTestAccess(3000)
  const testSalon = testSalons?.find((s) => s.id === salonId) ?? null
  const confirmKey = step.name === 'confirm' ? `${step.serviceId}:${step.staffId}` : null
  if (testSalon && confirmKey && testNameFor !== confirmKey) {
    setTestNameFor(confirmKey)
    if (!name.trim()) setName(testFirstName(testSalon.category === 'women'))
  }

  const shell = (content: ReactNode) => (
    <div className="kiosk-root" onPointerDown={() => (lastActivity.current = Date.now())}>
      {chrome}
      <div className="kiosk">
        {salon && (
          <header className="kiosk-top">
            <strong>{salon.name}</strong>
            <span>Borne d’accueil</span>
          </header>
        )}
        {offline && (
          <div className="kiosk-offline" role="alert">
            Connexion perdue. Les inscriptions sont en pause, nouvel essai automatique…
            <button type="button" onClick={() => void query.refresh()}>
              Réessayer
            </button>
          </div>
        )}
        <main className="kiosk-main">
          <div key={step.name} className="kiosk-step">
            {content}
          </div>
        </main>
      </div>
    </div>
  )

  if (!kioskKey) {
    return shell(
      <KioskPairing
        salonId={salonId}
        testKey={testSalon?.kioskKey ?? null}
        onPaired={setKioskKey}
      />,
    )
  }
  if (!salon) {
    return shell(
      <div className="kiosk-center">
        <p className="kiosk-hint">{query.error ? query.error.message : 'Chargement…'}</p>
      </div>,
    )
  }

  async function submit(op: string, args: Record<string, unknown>, title: string) {
    if (pending || offline) return
    setPending(true)
    setError(null)
    try {
      const ticket = await transport.call<KioskTicket>(
        op,
        { salonId, ...args, idemKey: idemKey.current },
        { kioskKey },
      )
      idemKey.current = newIdemKey()
      const at = Date.now()
      setClock(at)
      setLastTicket({ ref: ticket.ref, at })
      setStep({
        name: 'done',
        flow: op === 'kiosk.walkin' ? 'walkin' : 'checkin',
        title: title.replace('{name}', ticket.firstName),
        ticket,
        at,
      })
      void query.refresh()
    } catch (err) {
      const e =
        err instanceof PlatformClientError ? err : new PlatformClientError('server', errorMessage(err))
      if (e.offline) setError(e)
      else setStep({ name: 'refused', message: e.message })
    } finally {
      setPending(false)
    }
  }

  const walkinServices = salon.services.filter((s) => s.mode !== 'appointment')
  const serviceName = (id: string) => salon.services.find((s) => s.id === id)?.name ?? ''
  const now = Date.now()

  const errorBox = error && (
    <p className="kiosk-error" role="alert">
      Pas encore confirmé : la connexion a échoué. Touchez à nouveau pour réessayer.
    </p>
  )

  if (step.name === 'welcome') {
    const highlight = lastTicket && now - lastTicket.at < HIGHLIGHT_MS ? lastTicket.ref : null
    return shell(
      <div className="kiosk-welcome">
        <div className="kiosk-welcome-copy">
          <h1>Bienvenue</h1>
          <p className="kiosk-hint">
            Nouveau client ? Touchez le premier bouton et entrez votre prénom : votre ticket
            s’affiche aussitôt.
          </p>
          <div className="kiosk-choices">
            <button
              type="button"
              className="kiosk-choice"
              disabled={offline || !salon.openNow || walkinServices.length === 0}
              onClick={() => setStep({ name: 'service' })}
            >
              <strong>
                {salon.category === 'women'
                  ? 'Je suis arrivée sans réservation'
                  : 'Je suis arrivé sans réservation'}
              </strong>
              <span>
                {salon.openNow ? 'Prendre un ticket maintenant' : 'Le salon est fermé en ce moment'}
              </span>
            </button>
            <button
              type="button"
              className="kiosk-choice alt"
              disabled={offline}
              onClick={() => setStep({ name: 'checkin' })}
            >
              <strong>J’ai déjà pris une place</strong>
              <span>Scanner mon QR code ou taper mon code</span>
            </button>
          </div>
        </div>
        <QueueBoard salon={salon} highlight={highlight} now={now} />
      </div>,
    )
  }

  if (step.name === 'service') {
    return shell(
      <div className="kiosk-flow">
        <StepTrail steps={WALKIN_STEPS} current={0} variant="kiosk" />
        <StepHero icon="scissors" variant="kiosk">
          <h1>Quel service ?</h1>
          <p className="kiosk-hint">Touchez le service que vous voulez aujourd’hui.</p>
        </StepHero>
        <div className="kiosk-grid">
          {walkinServices.map((service) => {
            const e = estimateWait(salon, { serviceId: service.id, preference: 'first', staffId: null }, now)
            return (
              <button
                key={service.id}
                type="button"
                className="kiosk-option"
                disabled={!e.available}
                onClick={() => setStep({ name: 'staff', serviceId: service.id })}
              >
                <strong>{service.name}</strong>
                <span>
                  {service.priceMad} MAD · {e.available ? formatRange(e) : 'Personne de disponible'}
                </span>
              </button>
            )
          })}
        </div>
        <button type="button" className="kiosk-btn ghost" onClick={reset}>
          Retour
        </button>
      </div>,
    )
  }

  if (step.name === 'staff') {
    const qualified = salon.staff.filter(
      (s) => s.serviceIds.includes(step.serviceId) && s.status !== 'off',
    )
    const first = estimateWait(salon, { serviceId: step.serviceId, preference: 'first', staffId: null }, now)
    return shell(
      <div className="kiosk-flow">
        <StepTrail steps={WALKIN_STEPS} current={1} variant="kiosk" />
        <StepHero icon="person" variant="kiosk">
          <h1>Avec qui ?</h1>
          <p className="kiosk-hint">
            {serviceName(step.serviceId)} · « Premier disponible » est le plus rapide.
          </p>
        </StepHero>
        <div className="kiosk-grid">
          <button
            type="button"
            className="kiosk-option featured"
            onClick={() =>
              setStep({ name: 'confirm', serviceId: step.serviceId, preference: 'first', staffId: null })
            }
          >
            <strong>Premier disponible</strong>
            <span>
              {formatRange(first)} · {peopleLine(first.peopleAhead)}
            </span>
          </button>
          {qualified.map((s) => {
            const e = estimateWait(salon, { serviceId: step.serviceId, preference: 'staff', staffId: s.id }, now)
            return (
              <button
                key={s.id}
                type="button"
                className="kiosk-option"
                onClick={() =>
                  setStep({ name: 'confirm', serviceId: step.serviceId, preference: 'staff', staffId: s.id })
                }
              >
                <strong>{s.name}</strong>
                <span>
                  {formatRange(e)} · {peopleLine(e.peopleAhead)}
                </span>
              </button>
            )
          })}
        </div>
        <button type="button" className="kiosk-btn ghost" onClick={() => setStep({ name: 'service' })}>
          Retour
        </button>
      </div>,
    )
  }

  if (step.name === 'confirm') {
    const e = estimateWait(
      salon,
      { serviceId: step.serviceId, preference: step.preference, staffId: step.staffId },
      now,
    )
    const staff = salon.staff.find((s) => s.id === step.staffId)
    return shell(
      <form
        className="kiosk-flow"
        onSubmit={(ev) => {
          ev.preventDefault()
          void submit(
            'kiosk.walkin',
            { serviceId: step.serviceId, preference: step.preference, staffId: step.staffId, name },
            'Merci {name}, vous êtes dans la file',
          )
        }}
      >
        <StepTrail steps={WALKIN_STEPS} current={2} variant="kiosk" />
        <StepHero icon="name" variant="kiosk">
          <h1>Votre prénom</h1>
          <p className="kiosk-hint">Il sert à vous appeler. Vérifiez puis touchez « Confirmer ».</p>
        </StepHero>
        <input
          className="kiosk-input"
          value={name}
          onChange={(ev) => setName(ev.target.value)}
          placeholder="Prénom ou pseudo"
          maxLength={40}
          autoFocus
          aria-label="Prénom ou pseudo"
        />
        <div className="kiosk-summary">
          <span>
            {serviceName(step.serviceId)} · {staff ? staff.name : 'Premier disponible'}
          </span>
          <strong>
            {peopleLine(e.peopleAhead)}
            {e.remoteAhead > 0
              ? ` (dont ${e.remoteAhead} réservé${e.remoteAhead > 1 ? 's' : ''} en ligne, pas encore arrivé${e.remoteAhead > 1 ? 's' : ''})`
              : ''}
          </strong>
          <span>{waitLine(e)}</span>
        </div>
        {errorBox}
        <div className="kiosk-actions">
          <button type="button" className="kiosk-btn ghost" onClick={() => setStep({ name: 'staff', serviceId: step.serviceId })}>
            Retour
          </button>
          <button type="submit" className="kiosk-btn" disabled={pending || offline || !name.trim()}>
            {pending ? 'Enregistrement…' : 'Confirmer'}
          </button>
        </div>
      </form>,
    )
  }

  if (step.name === 'checkin' || step.name === 'scan') {
    scanHandler.current = (value) =>
      void submit('kiosk.checkin', { code: value }, 'Bienvenue {name}, votre arrivée est validée')
    return shell(
      <div className="kiosk-flow">
        <StepTrail steps={CHECKIN_STEPS} current={0} variant="kiosk" />
        <StepHero icon="code" variant="kiosk">
          <h1>Votre arrivée</h1>
          <p className="kiosk-hint">
            {step.name === 'scan'
              ? 'Montrez le QR code de votre place à la caméra.'
              : 'Tapez le code à 6 chiffres affiché dans l’application.'}
          </p>
        </StepHero>
        {step.name === 'scan' ? (
          <QrScan onCode={onScan} onCancel={() => setStep({ name: 'checkin' })} />
        ) : (
          <>
            {testSalon && (
              <div className="kiosk-test">
                <span>
                  {testSalon.pendingCheckins.length > 0
                    ? 'Accès test · touchez une place en ligne pour remplir son code, puis « Valider » :'
                    : 'Accès test · aucune place en ligne en attente d’arrivée.'}
                </span>
                <div className="kiosk-test-list">
                  {testSalon.pendingCheckins.map((p) => (
                    <button
                      key={p.ref}
                      type="button"
                      className={`kiosk-test-chip${code === p.code ? ' active' : ''}`}
                      onClick={() => setCode(p.code)}
                    >
                      <strong>{p.ref}</strong> {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="kiosk-code" aria-live="polite">
              {code.padEnd(6, '•').split('').map((c, i) => (
                <span key={i}>{c}</span>
              ))}
            </div>
            <Keypad value={code} onChange={setCode} />
            {errorBox}
            <div className="kiosk-actions">
              <button type="button" className="kiosk-btn ghost" onClick={reset}>
                Retour
              </button>
              {canScanQr() && (
                <button type="button" className="kiosk-btn ghost" onClick={() => setStep({ name: 'scan' })}>
                  Scanner le QR code
                </button>
              )}
              <button
                type="button"
                className="kiosk-btn"
                disabled={code.length !== 6 || pending || offline}
                onClick={() =>
                  void submit('kiosk.checkin', { code }, 'Bienvenue {name}, votre arrivée est validée')
                }
              >
                {pending ? 'Vérification…' : 'Valider'}
              </button>
            </div>
          </>
        )}
      </div>,
    )
  }

  if (step.name === 'done') {
    const t = step.ticket
    const secondsLeft = Math.max(0, Math.ceil((DONE_MS - (clock - step.at)) / 1000))
    const trail = step.flow === 'walkin' ? WALKIN_STEPS : CHECKIN_STEPS
    return shell(
      <div className="kiosk-center kiosk-done">
        <StepTrail steps={trail} current={trail.length - 1} variant="kiosk" />
        <span className="kiosk-success">
          <StepGlyph icon="check" />
        </span>
        <h1>{step.title}</h1>
        <div className="kiosk-ticket">
          <span>Ticket</span>
          <strong>{t.ref}</strong>
        </div>
        <p className="kiosk-result">
          {t.status === 'called'
            ? 'Vous êtes appelé : présentez-vous maintenant.'
            : t.status === 'in_service'
              ? 'Votre service est en cours.'
              : `Ticket ${t.ref} · ${peopleLine(t.estimate.peopleAhead)} · ${waitLine(t.estimate)}`}
        </p>
        <p className="kiosk-hint">
          Retenez votre numéro : il s’affiche dans la file de l’accueil.
        </p>
        <button type="button" className="kiosk-btn" onClick={reset}>
          Terminer · retour à l’accueil dans {secondsLeft} s
        </button>
        <div className="kiosk-countdown" aria-hidden="true">
          <span style={{ animationDuration: `${DONE_MS}ms` }} />
        </div>
      </div>,
    )
  }

  return shell(
    <div className="kiosk-center">
      <h1>Impossible pour le moment</h1>
      <p className="kiosk-result">{step.message}</p>
      <button type="button" className="kiosk-btn" onClick={reset}>
        Retour à l’accueil
      </button>
    </div>,
  )
}
