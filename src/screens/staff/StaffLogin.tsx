import { useState } from 'react'
import { PhoneField } from '../../components/PhoneField'
import { TopbarBrand } from '../../components/TopbarBrand'
import { usePlatform } from '../../platform/client/PlatformProvider'
import { useTestAccess } from '../../platform/client/testAccess'
import type { StaffRole, StaffSessionInfo } from '../../platform/client/staffSession'
import { errorMessage } from '../../platform/client/transport'

const COPY: Record<StaffRole, { title: string; lead: string; hint: string }> = {
  manager: {
    title: 'Espace gérant',
    lead: 'Gérez la file, l’équipe, les services et la borne de votre salon.',
    hint: 'Atlas : 06 11 22 33 44 · Salon Lina (exemple) : 06 44 55 66 77',
  },
  staff: {
    title: 'Espace équipe',
    lead: 'Appelez vos clients, démarrez et terminez vos services.',
    hint: 'Utilisez le numéro enregistré par le gérant de votre salon.',
  },
}

export function StaffLogin({
  role,
  onLogin,
}: {
  role: StaffRole
  onLogin: (session: StaffSessionInfo) => void
}) {
  const { transport } = usePlatform()
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const copy = COPY[role]

  const test = useTestAccess(15_000)
  const quick = (test ?? []).flatMap((salon) =>
    (role === 'manager' ? salon.managers : salon.staff).map((person) => ({
      ...person,
      salonName: salon.name,
      women: salon.category === 'women',
    })),
  )

  async function login(withPhone: string) {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      const session = await transport.call<StaffSessionInfo>('auth.login', {
        phone: withPhone,
        role,
      })
      onLogin(session)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    void login(phone)
  }

  return (
    <div className="app-screen">
      <header className="app-topbar">
        <span className="topbar-spacer" />
        <TopbarBrand />
        <span className="topbar-spacer" />
      </header>
      <div className="app-content login-body">
        <p className="eyebrow">Personnel du salon</p>
        <h1>{copy.title}</h1>
        <p className="lead">{copy.lead}</p>
        {quick.length > 0 && (
          <div className="panel quick-access">
            <p className="tiny muted">Accès test · touchez un nom pour entrer directement</p>
            <div className="quick-access-list">
              {quick.map((person) => (
                <button
                  key={person.phone}
                  type="button"
                  className={`quick-access-btn${person.women ? ' women' : ''}`}
                  disabled={pending}
                  onClick={() => void login(person.phone)}
                >
                  <strong>{person.name}</strong>
                  <span>{person.salonName}</span>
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
          {error && <p className="form-error">{error}</p>}
          <button type="submit" className="btn" disabled={pending}>
            {pending ? 'Connexion…' : 'Continuer'}
          </button>
        </form>
        <div className="panel">
          <p className="tiny muted" style={{ margin: 0 }}>
            {copy.hint}
          </p>
        </div>
      </div>
    </div>
  )
}
