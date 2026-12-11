import { useState } from 'react'
import { newIdemKey } from '../../platform/client/PlatformProvider'
import type { PublicSalon, StaffTicket } from '../../platform/types'

/** Ajout manuel d’un client sur place, si la borne n’est pas disponible. */
export function WalkInForm({
  salon,
  disabled,
  onSubmit,
}: {
  salon: PublicSalon
  disabled: boolean
  onSubmit: (args: Record<string, unknown>) => Promise<StaffTicket | null>
}) {
  const walkin = salon.services.filter((s) => s.mode !== 'appointment')
  const [name, setName] = useState('')
  const [serviceId, setServiceId] = useState(walkin[0]?.id ?? '')
  const [staffId, setStaffId] = useState('')
  const [idemKey, setIdemKey] = useState(newIdemKey)
  const qualified = salon.staff.filter(
    (s) => s.serviceIds.includes(serviceId) && s.status !== 'off',
  )

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const ticket = await onSubmit({
      name,
      serviceId,
      preference: staffId ? 'staff' : 'first',
      staffId: staffId || null,
      idemKey,
    })
    if (ticket) {
      setName('')
      setStaffId('')
      setIdemKey(newIdemKey())
    }
  }

  return (
    <form className="panel stack" onSubmit={submit}>
      <strong>Ajouter un client sur place</strong>
      <span className="tiny muted">
        À utiliser si la borne est indisponible. Le client entre dans la même file, marqué présent.
      </span>
      <label className="form-row">
        <span className="tiny muted">Prénom ou pseudo</span>
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} />
      </label>
      <label className="form-row">
        <span className="tiny muted">Service</span>
        <select
          value={serviceId}
          onChange={(e) => {
            setServiceId(e.target.value)
            setStaffId('')
          }}
        >
          {walkin.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="form-row">
        <span className="tiny muted">Avec</span>
        <select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
          <option value="">Premier disponible</option>
          {qualified.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="btn" disabled={disabled || !name.trim() || !serviceId}>
        Ajouter à la file
      </button>
    </form>
  )
}
