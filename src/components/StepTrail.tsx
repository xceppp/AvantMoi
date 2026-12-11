import type { ReactNode } from 'react'

export type StepIcon =
  | 'salon'
  | 'scissors'
  | 'person'
  | 'name'
  | 'clock'
  | 'ticket'
  | 'code'
  | 'check'

const PATHS: Record<StepIcon, ReactNode> = {
  salon: (
    <>
      <path d="M4 10h16v10H4z" />
      <path d="M3 10l2-6h14l2 6" />
      <path d="M10 20v-5h4v5" />
    </>
  ),
  scissors: (
    <>
      <circle cx="6" cy="7" r="3" />
      <circle cx="6" cy="17" r="3" />
      <path d="M8.5 8.5L20 19M8.5 15.5L20 5" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </>
  ),
  name: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="11" r="2.2" />
      <path d="M5.8 16c.7-1.6 1.8-2.4 3.2-2.4s2.5.8 3.2 2.4M14.5 10h4M14.5 13.5h3" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  ticket: (
    <>
      <path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 0 0-4V6H3z" />
      <path d="M14 6v12" strokeDasharray="2 2" />
    </>
  ),
  code: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM20 14v.01M20 20h-3M14 20v.01" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.5l2.8 2.8L16.5 9.5" />
    </>
  ),
}

export function StepGlyph({ icon, className }: { icon: StepIcon; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[icon]}
    </svg>
  )
}

export interface TrailStep {
  label: string
  icon: StepIcon
}

/** Fil d’étapes : où l’on est, ce qui est fait, ce qui reste. */
export function StepTrail({
  steps,
  current,
  variant = 'app',
}: {
  steps: TrailStep[]
  current: number
  variant?: 'app' | 'kiosk'
}) {
  return (
    <ol
      className={`step-trail step-trail-${variant}`}
      aria-label={
        current >= steps.length
          ? 'Toutes les étapes sont terminées'
          : `Étape ${current + 1} sur ${steps.length} : ${steps[current].label}`
      }
    >
      {steps.map((step, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'todo'
        return (
          <li key={step.label} className={`step-trail-item ${state}`}>
            <span className="step-trail-dot">
              <StepGlyph icon={i < current ? 'check' : step.icon} />
            </span>
            <span className="step-trail-label">
              <small>Étape {i + 1}</small>
              {step.label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** En-tête illustré d’une étape : grande icône + titre. */
export function StepHero({
  icon,
  children,
  variant = 'app',
}: {
  icon: StepIcon
  children: ReactNode
  variant?: 'app' | 'kiosk'
}) {
  return (
    <div className={`step-hero step-hero-${variant}`}>
      <span className="step-hero-icon">
        <StepGlyph icon={icon} />
      </span>
      <div className="step-hero-text">{children}</div>
    </div>
  )
}
