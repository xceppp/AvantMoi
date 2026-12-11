import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CATEGORY_SINGLE, DAY_LABEL } from '../../platform/client/labels'
import { usePlatform, useStoredValue } from '../../platform/client/PlatformProvider'
import type { DayHours, ManagerView, SalonCategory } from '../../platform/types'
import type { RunAction } from './ManagerApp'

/** Lundi en premier pour l’affichage ; l’index reste celui de JavaScript (0 = dimanche). */
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]

export function kioskPath(mode: 'live' | 'demo', salonId: string) {
  return mode === 'demo' ? `/demo/borne/${salonId}` : `/borne/${salonId}`
}

export function ManagerSalon({
  view,
  run,
  pending,
}: {
  view: ManagerView
  run: RunAction
  pending: boolean
}) {
  const navigate = useNavigate()
  const { mode } = usePlatform()
  const salonId = view.salon.id
  const [, setKioskKey] = useStoredValue<string>(`kiosk-key:${salonId}`)
  const s = view.settings
  const [category, setCategory] = useState<SalonCategory>(s.category)
  const [phone, setPhone] = useState(s.phone)
  const [hours, setHours] = useState<(DayHours | null)[]>(s.hours)
  const [capacity, setCapacity] = useState(s.queueCapacity?.toString() ?? '')
  const [expiry, setExpiry] = useState(s.ticketExpiryMinutes?.toString() ?? '')
  const path = kioskPath(mode, salonId)
  const fullUrl = `${window.location.origin}${path}`

  function setDay(day: number, value: DayHours | null) {
    setHours(hours.map((h, i) => (i === day ? value : h)))
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    await run(
      'manager.settings',
      {
        category,
        phone,
        hours,
        queueCapacity: capacity.trim() === '' ? null : Number(capacity),
        ticketExpiryMinutes: expiry.trim() === '' ? null : Number(expiry),
      },
      'Réglages enregistrés.',
    )
  }

  return (
    <div className="stack">
      <form className="panel stack" onSubmit={save}>
        <strong>Le salon</strong>
        <div className="form-grid">
          <label className="form-row">
            <span className="tiny muted">Catégorie</span>
            <select value={category} onChange={(e) => setCategory(e.target.value as SalonCategory)}>
              {(Object.keys(CATEGORY_SINGLE) as SalonCategory[]).map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_SINGLE[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="form-row">
            <span className="tiny muted">Téléphone de contact</span>
            <input value={phone} inputMode="tel" onChange={(e) => setPhone(e.target.value)} />
          </label>
          <label className="form-row">
            <span className="tiny muted">Capacité de la file (vide = sans limite)</span>
            <input
              type="number"
              min={1}
              max={200}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
            />
          </label>
          <label className="form-row">
            <span className="tiny muted">Expiration d’une place à distance (min, vide = jamais)</span>
            <input
              type="number"
              min={10}
              max={600}
              value={expiry}
              onChange={(e) => setExpiry(e.target.value)}
            />
          </label>
        </div>

        <fieldset className="hours-grid">
          <legend className="tiny muted">Horaires d’ouverture</legend>
          {DAY_ORDER.map((day) => {
            const value = hours[day]
            return (
              <div key={day} className="hours-row">
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={Boolean(value)}
                    onChange={(e) =>
                      setDay(day, e.target.checked ? { open: '09:00', close: '21:00' } : null)
                    }
                  />
                  {DAY_LABEL[day]}
                </label>
                {value ? (
                  <span className="hours-inputs">
                    <input
                      type="time"
                      value={value.open}
                      onChange={(e) => setDay(day, { ...value, open: e.target.value })}
                      aria-label={`Ouverture ${DAY_LABEL[day]}`}
                    />
                    <input
                      type="time"
                      value={value.close}
                      onChange={(e) => setDay(day, { ...value, close: e.target.value })}
                      aria-label={`Fermeture ${DAY_LABEL[day]}`}
                    />
                  </span>
                ) : (
                  <span className="tiny muted">Fermé</span>
                )}
              </div>
            )
          })}
        </fieldset>
        <button type="submit" className="btn" disabled={pending}>
          Enregistrer les réglages
        </button>
      </form>

      <div className="panel stack">
        <strong>Borne d’accueil</strong>
        <p className="tiny muted">
          Ouvrez cette adresse sur la tablette du salon, en mode paysage. La première fois, elle
          demande la clé ci-dessous. La borne peut seulement inscrire des clients et valider des
          arrivées pour {view.salon.name}.
        </p>
        <div className="fact-list">
          <div className="fact">
            <span>Adresse</span>
            <strong className="wrap-anywhere">{fullUrl}</strong>
          </div>
          <div className="fact">
            <span>Clé de la borne</span>
            <strong className="checkin-code">{s.kioskKey}</strong>
          </div>
        </div>
        <div className="barber-actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              setKioskKey(s.kioskKey)
              navigate(path)
            }}
          >
            Ouvrir la borne sur cet appareil
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={pending}
            onClick={() => {
              if (window.confirm('Changer la clé ? Les tablettes déjà associées devront la ressaisir.')) {
                void run('manager.kioskKey', {}, 'Nouvelle clé créée.')
              }
            }}
          >
            Changer la clé
          </button>
        </div>
      </div>
    </div>
  )
}
