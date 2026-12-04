import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  COUNTRIES,
  DEFAULT_COUNTRY,
  type Country,
} from '../data/countries'
import { canonicalPhone } from '../logic/phone'

function Flag({ iso }: { iso: string }) {
  return (
    <img
      className="country-flag"
      alt=""
      width={28}
      height={20}
      src={`https://flagcdn.com/w80/${iso.toLowerCase()}.png`}
    />
  )
}

export function PhoneField({
  onChange,
  required = true,
}: {
  onChange: (storedPhone: string) => void
  required?: boolean
}) {
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY)
  const [national, setNational] = useState('')
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = useId()

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return COUNTRIES
    return COUNTRIES.filter(
      (item) =>
        item.name.toLowerCase().includes(needle) ||
        item.dial.includes(needle) ||
        item.iso.toLowerCase().includes(needle),
    )
  }, [query])

  useEffect(() => {
    onChange(national.trim() ? canonicalPhone(`+${country.dial}${national}`) : '')
  }, [country, national, onChange])

  useEffect(() => {
    if (!open) return
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', onPointer)
    return () => window.removeEventListener('mousedown', onPointer)
  }, [open])

  return (
    <div className="phone-field" ref={rootRef}>
      <button
        type="button"
        className="country-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
      >
        <Flag iso={country.iso} />
        <span>+{country.dial}</span>
      </button>
      <input
        inputMode="tel"
        autoComplete="tel-national"
        placeholder={country.iso === 'MA' ? '6 XX XX XX XX' : 'Numéro'}
        value={national}
        onChange={(event) => setNational(event.target.value)}
        required={required}
        aria-label="Numéro de téléphone"
      />
      {open && (
        <div className="country-menu" id={listId} role="listbox">
          <input
            className="country-search"
            placeholder="Pays ou indicatif"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Chercher un pays"
          />
          {matches.map((item) => (
            <button
              key={item.iso}
              type="button"
              role="option"
              aria-selected={item.iso === country.iso}
              className={`country-option ${item.iso === country.iso ? 'active' : ''}`}
              onClick={() => {
                setCountry(item)
                setOpen(false)
                setQuery('')
              }}
            >
              <Flag iso={item.iso} />
              <span className="country-name">{item.name}</span>
              <span className="country-dial">+{item.dial}</span>
            </button>
          ))}
          {matches.length === 0 && (
            <p className="tiny muted country-empty">Aucun pays</p>
          )}
        </div>
      )}
    </div>
  )
}
