import { useState } from 'react'
import { STAFF_STATUS_LABEL, STAFF_STATUS_TONE } from '../../platform/client/labels'
import type { ManagerView, StaffMember } from '../../platform/types'
import type { RunAction } from './ManagerApp'

interface Draft {
  id?: string
  name: string
  phone: string
  serviceIds: string[]
  active: boolean
}

const EMPTY: Draft = { name: '', phone: '', serviceIds: [], active: true }

function toDraft(member: StaffMember): Draft {
  return {
    id: member.id,
    name: member.name,
    phone: member.phone,
    serviceIds: member.serviceIds,
    active: member.active,
  }
}

export function ManagerTeam({
  view,
  run,
  pending,
}: {
  view: ManagerView
  run: RunAction
  pending: boolean
}) {
  const [draft, setDraft] = useState<Draft | null>(null)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!draft) return
    const result = await run('manager.staff', { staff: draft }, `${draft.name} enregistré.`)
    if (result) setDraft(null)
  }

  return (
    <div className="stack">
      <p className="tiny muted">
        Chaque membre ne reçoit que les clients des services cochés. Il se connecte sur /barber1
        avec son numéro.
      </p>
      {view.staffFull.map((member) => (
        <article key={member.id} className="queue-item">
          <header className="row-between">
            <div>
              <strong>{member.name}</strong>
              <div className="sub">
                {member.phone} ·{' '}
                {member.serviceIds
                  .map((id) => view.servicesAll.find((s) => s.id === id)?.name)
                  .filter(Boolean)
                  .join(', ') || 'aucun service'}
              </div>
            </div>
            <div className="queue-actions">
              <span className={`status-pill ${member.active ? STAFF_STATUS_TONE[member.status] : 'neutral'}`}>
                {member.active ? STAFF_STATUS_LABEL[member.status] : 'Désactivé'}
              </span>
              <button type="button" className="btn-ghost btn-small" onClick={() => setDraft(toDraft(member))}>
                Modifier
              </button>
            </div>
          </header>
        </article>
      ))}

      {draft ? (
        <form className="panel stack" onSubmit={save}>
          <strong>{draft.id ? `Modifier ${draft.name}` : 'Nouveau membre'}</strong>
          <label className="form-row">
            <span className="tiny muted">Nom</span>
            <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} required />
          </label>
          <label className="form-row">
            <span className="tiny muted">Téléphone (sert à se connecter)</span>
            <input
              value={draft.phone}
              inputMode="tel"
              onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              required
            />
          </label>
          <fieldset className="check-group">
            <legend className="tiny muted">Services qu’il ou elle peut faire</legend>
            {view.servicesAll.map((service) => (
              <label key={service.id} className="check-row">
                <input
                  type="checkbox"
                  checked={draft.serviceIds.includes(service.id)}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      serviceIds: e.target.checked
                        ? [...draft.serviceIds, service.id]
                        : draft.serviceIds.filter((id) => id !== service.id),
                    })
                  }
                />
                {service.name}
              </label>
            ))}
          </fieldset>
          <label className="check-row">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
            />
            Actif (peut se connecter et recevoir des clients)
          </label>
          <div className="barber-actions">
            <button type="submit" className="btn" disabled={pending}>
              Enregistrer
            </button>
            <button type="button" className="btn-ghost" onClick={() => setDraft(null)}>
              Annuler
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn-secondary" onClick={() => setDraft(EMPTY)}>
          Ajouter un membre du personnel
        </button>
      )}
    </div>
  )
}
