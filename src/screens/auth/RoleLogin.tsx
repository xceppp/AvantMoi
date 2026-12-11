import { useContext, useState } from 'react'
import { AUDIENCE, ClientAudienceContext } from '../client/audience'
import { PhoneField } from '../../components/PhoneField'
import { TopbarBrand } from '../../components/TopbarBrand'
import { SALON_PHONES } from '../../data/seed'
import { canonicalPhone } from '../../logic/phone'
import { useTestAccess } from '../../platform/client/testAccess'
import { reverseGeocodeCity } from '../../services/osmPlaces'
import { useApp } from '../../store/AppStore'
import type { UserRole } from '../../types'

const COPY: Record<
  UserRole,
  { title: string; lead: string; hint: string }
> = {
  client: {
    title: 'Espace client',
    lead: 'Connectez-vous avec votre numéro, ou créez votre compte pour commencer.',
    hint: 'Un seul compte par numéro. La création enregistre votre nom et votre ville.',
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

type ClientMode = 'login' | 'register'

const TEST_CLIENTS = [
  { fullName: 'Amal Idrissi', phone: '+212 7 00 00 00 01' },
  { fullName: 'Bilal Amrani', phone: '+212 7 00 00 00 02' },
  { fullName: 'Chaimae Ouali', phone: '+212 7 00 00 00 03' },
]

export function RoleLogin({
  expectedRole,
  portalLabel,
}: {
  expectedRole: UserRole
  portalLabel: string
}) {
  const { loginWithPhone, registerClient, state } = useApp()
  const audience = useContext(ClientAudienceContext)
  const [mode, setMode] = useState<ClientMode>('login')
  const [phone, setPhone] = useState('')
  const [fullName, setFullName] = useState('')
  const [city, setCity] = useState('')
  const [locatedAt, setLocatedAt] = useState<{
    lat: number
    lng: number
  } | null>(null)
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const copy = COPY[expectedRole]
  const isClientRegister = expectedRole === 'client' && mode === 'register'
  const testAccess = useTestAccess(30_000)

  function enterAsTestClient(client: (typeof TEST_CLIENTS)[number]) {
    const stored = canonicalPhone(client.phone)
    if (state.accounts.some((a) => a.phone === stored && a.role === 'client')) {
      const result = loginWithPhone(stored, 'client')
      setError(result.ok ? null : result.error)
      return
    }
    const result = registerClient({
      phone: stored,
      fullName: client.fullName,
      city: 'Meknès',
      location: null,
    })
    setError(result.ok ? null : result.error)
  }

  function switchMode(next: ClientMode) {
    setMode(next)
    setError(null)
  }

  function locateCity() {
    setError(null)
    if (!navigator.geolocation) {
      setError('Cet appareil ne donne pas la position. Entrez votre ville.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const found = await reverseGeocodeCity(
            pos.coords.latitude,
            pos.coords.longitude,
          )
          if (!found) {
            setError('Ville introuvable. Entrez-la manuellement.')
            setLocating(false)
            return
          }
          setCity(found.city)
          setLocatedAt({ lat: found.lat, lng: found.lng })
        } catch {
          setError('Impossible de localiser la ville. Entrez-la manuellement.')
        } finally {
          setLocating(false)
        }
      },
      (err) => {
        setLocating(false)
        setError(
          err.code === err.PERMISSION_DENIED
            ? 'Localisation refusée. Entrez votre ville manuellement.'
            : 'Position indisponible. Entrez votre ville manuellement.',
        )
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    )
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (isClientRegister) {
      const result = registerClient({
        phone,
        fullName,
        city,
        location: locatedAt,
      })
      if (!result.ok) setError(result.error)
      else setError(null)
      return
    }

    const result = loginWithPhone(phone, expectedRole)
    if (!result.ok) setError(result.error)
    else setError(null)
  }

  return (
    <div className="app-screen">
      <header className="app-topbar">
        <span className="topbar-spacer" />
        <TopbarBrand />
        <span className="topbar-spacer" />
      </header>

      <div className="app-content login-body">
        <p className="eyebrow">
          {audience ? `AvantMoi · Espace ${AUDIENCE[audience].label}` : state.salon.name} ·{' '}
          {portalLabel}
        </p>
        <h1>
          {isClientRegister ? 'Créer mon compte' : copy.title}
        </h1>
        <p className="lead">
          {isClientRegister
            ? 'Renseignez votre numéro, votre nom complet et votre ville pour rejoindre AvantMoi.'
            : copy.lead}
        </p>

        {expectedRole === 'client' && testAccess && (
          <div className="panel quick-access">
            <p className="tiny muted">Accès test · touchez un client pour entrer directement</p>
            <div className="quick-access-list">
              {TEST_CLIENTS.map((client) => (
                <button
                  key={client.phone}
                  type="button"
                  className="quick-access-btn"
                  onClick={() => enterAsTestClient(client)}
                >
                  <strong>{client.fullName}</strong>
                  <span>{client.phone}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <form className="stack" onSubmit={submit}>
          <label className="form-row">
            <span className="tiny muted">Numéro de téléphone</span>
            <PhoneField onChange={setPhone} />
          </label>

          {isClientRegister && (
            <>
              <label className="form-row">
                <span className="tiny muted">Nom complet</span>
                <input
                  placeholder="Prénom et nom"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </label>

              <label className="form-row">
                <span className="tiny muted">Ville</span>
                <input
                  placeholder="Ex. Meknès"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value)
                    setLocatedAt(null)
                  }}
                  autoComplete="address-level2"
                  required
                />
              </label>

              <button
                type="button"
                className="btn-ghost"
                onClick={locateCity}
                disabled={locating}
              >
                {locating ? 'Localisation…' : 'Localiser ma ville'}
              </button>
            </>
          )}

          {error && <p className="form-error">{error}</p>}

          <button type="submit" className="btn">
            {isClientRegister ? 'Créer mon compte' : 'Continuer'}
          </button>
        </form>

        {expectedRole === 'client' && (
          <p className="auth-switch">
            {mode === 'login' ? (
              <>
                Nouveau ?{' '}
                <button
                  type="button"
                  className="linkish"
                  onClick={() => switchMode('register')}
                >
                  Créer mon compte
                </button>
              </>
            ) : (
              <>
                Déjà un compte ?{' '}
                <button
                  type="button"
                  className="linkish"
                  onClick={() => switchMode('login')}
                >
                  Se connecter
                </button>
              </>
            )}
          </p>
        )}

        <div className="panel">
          <p className="tiny muted" style={{ margin: 0 }}>
            {isClientRegister
              ? 'Votre ville sert à trouver les salons autour de vous. Vous pouvez la saisir ou la localiser.'
              : copy.hint}
          </p>
        </div>
      </div>
    </div>
  )
}
