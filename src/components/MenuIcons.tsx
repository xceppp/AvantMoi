import type { ReactNode } from 'react'

type IconName =
  | 'availability'
  | 'favorites'
  | 'points'
  | 'map'
  | 'proximity'
  | 'queue'
  | 'mark'

const PATHS: Record<IconName, ReactNode> = {
  mark: (
    <>
      <path d="M8 4h8v16H8z" opacity="0.15" />
      <path
        d="M7 5.5 12 3l5 2.5v6.2c0 3.4-2.1 5.8-5 7.3-2.9-1.5-5-3.9-5-7.3V5.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M9.2 11.2h5.6M12 8.4v5.6" stroke="currentColor" strokeWidth="1.6" />
    </>
  ),
  availability: (
    <>
      <circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 8.2v4.1l2.6 1.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </>
  ),
  favorites: (
    <path
      d="M12 18.4 6.8 13.7a3.4 3.4 0 0 1 4.7-4.9L12 9.4l.5-.6a3.4 3.4 0 0 1 4.7 4.9L12 18.4Z"
      fill="currentColor"
    />
  ),
  points: (
    <>
      <circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 7.8v8.4M9.2 10.2c.5-1.2 1.5-1.8 2.8-1.8 1.7 0 2.8.9 2.8 2.2S13.7 13 12 13s-2.8.8-2.8 2.1c0 1.3 1.2 2.2 2.9 2.2 1.3 0 2.3-.6 2.8-1.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
    </>
  ),
  map: (
    <>
      <path
        d="M5.5 7.2 9.8 5.5l4.4 1.7 4.3-1.7v11.6l-4.3 1.7-4.4-1.7-4.3 1.7V7.2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
      <path d="M9.8 5.5v11.6M14.2 7.2v11.6" stroke="currentColor" strokeWidth="1.55" />
    </>
  ),
  proximity: (
    <>
      <circle cx="12" cy="11" r="3.1" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 18.6s-5.4-4.1-5.4-7.7a5.4 5.4 0 0 1 10.8 0c0 3.6-5.4 7.7-5.4 7.7Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.55"
      />
    </>
  ),
  queue: (
    <>
      <path
        d="M6.5 8.2h11M6.5 12h11M6.5 15.8h7.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="17.2" cy="15.8" r="1.5" fill="currentColor" />
    </>
  ),
}

export function MenuIcon({
  name,
  className = '',
}: {
  name: IconName
  className?: string
}) {
  return (
    <svg
      className={`menu-icon ${className}`.trim()}
      viewBox="0 0 24 24"
      width="24"
      height="24"
      aria-hidden
    >
      {PATHS[name]}
    </svg>
  )
}
