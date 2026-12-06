type ArrowDir = 'left' | 'right'

/** Flèche circulaire unique dans toute l’app. */
export function CircleArrow({
  onClick,
  label,
  direction = 'left',
  disabled = false,
}: {
  onClick: () => void
  label: string
  direction?: ArrowDir
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className={`circle-arrow dir-${direction}`}
      onClick={onClick}
      aria-label={label}
      title={label}
      disabled={disabled}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
        {direction === 'left' ? (
          <path
            d="M15.2 5.2 8.4 12l6.8 6.8"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M8.8 5.2 15.6 12l-6.8 6.8"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </button>
  )
}

export function BackArrow({
  onClick,
  label = 'Retour',
}: {
  onClick: () => void
  label?: string
}) {
  return <CircleArrow onClick={onClick} label={label} direction="left" />
}
