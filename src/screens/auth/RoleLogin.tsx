import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SALON_PHONES } from '../../data/seed'
import { useApp } from '../../store/AppStore'
import type { UserRole } from '../../types'

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(id)
  }, [])
  return new Intl.DateTimeFormat('fr-MA', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(now)
}

const COPY: Record<
  UserRole,
  { title: string; lead: string; hint: string }
> = {
  client: {
    title: 'Espace client',
    lead: 'Entrez votre numéro pour comparer l’attente et prendre votre place.',
    hint: 'Un seul compte par numéro. Si le numéro existe déjà, vous êtes reconnecté à votre historique.',
  },
  admin: {
    title: 'Espace admin',
    lead: 'Connexion gérant : gérez l’équipe, la file et les walk-ins.',
    hint: `Numéro gérant du salon : ${SALON_PHONES.admin.replace(/(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/, '$1 $2 $3 $4 $5')}`,
  },
  barber: {
    title: 'Espace coiffeur',
    lead: 'Connexion coiffeur : gérez votre file et prévenez le prochain client.',
    hint: 'Utilisez le numéro enregistré par le gérant pour votre compte.',
  },
}

export function RoleLogin({
  expectedRole,
  portalLabel,
}: {
  expectedRole: UserRole
  portalLabel: string
}) {
  const { loginWithPhone, state } = useApp()
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const time = useClock()
  const copy = COPY[expectedRole]

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const result = loginWithPhone(phone, name, expectedRole)
    if (!result.ok) setError(result.error)
    else setError(null)
  }

  return (
    <div className="app-screen">
      <header className="app-topbar">
        <span>{time}</span>
        <strong>AvantMoi</strong>
        <span className="topbar-spacer" />
      </header>

      <div className="app-content login-body">
        <p className="eyebrow">
          {state.salon.name} · {portalLabel}
        </p>
        <h1>{copy.title}</h1>
        <p className="lead">{copy.lead}</p>

        <form className="stack" onSubmit={submit}>
          <label className="form-row">
            <span className="tiny muted">Numéro de téléphone</span>
            <input
              inputMode="tel"
              autoComplete="tel"
              placeholder="06 XX XX XX XX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </label>
          {expectedRole === 'client' && (
            <label className="form-row">
              <span className="tiny muted">Prénom (première connexion)</span>
              <input
                placeholder="Votre prénom"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          {error && <p className="form-error">{error}</p>}
          <button type="submit" className="btn">
            Continuer
          </button>
        </form>

        <div className="panel">
          <p className="tiny muted" style={{ margin: 0 }}>
            {copy.hint}
          </p>
        </div>

        <nav className="portal-links">
          <Link to="/client">/client</Link>
          <Link to="/admin">/admin</Link>
          <Link to="/barber1">/barber1</Link>
        </nav>
      </div>
    </div>
  )
}
