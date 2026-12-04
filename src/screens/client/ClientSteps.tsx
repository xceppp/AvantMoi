const STEPS = ['La coupe', "L'attente", 'Votre place'] as const

export function ClientSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="step-note" aria-label="Étapes">
      {STEPS.map((label, index) => {
        const number = index + 1
        const state =
          number === current ? 'current' : number < current ? 'done' : ''
        return (
          <li key={label} className={state}>
            {number}. {label}
          </li>
        )
      })}
    </ol>
  )
}
