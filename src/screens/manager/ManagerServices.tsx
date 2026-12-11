import { useState } from 'react'
import { KIND_LABEL, MODE_LABEL } from '../../platform/client/labels'
import type { ManagerView, PlatformService, ServiceKind, ServiceMode } from '../../platform/types'
import type { RunAction } from './ManagerApp'

type Draft = Omit<PlatformService, 'id'> & { id?: string }

const EMPTY: Draft = {
  name: '',
  kind: 'coupe',
  priceMad: 50,
  durationMinutes: 30,
  mode: 'walkin',
  active: true,
}

export function ManagerServices({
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
    const result = await run('manager.service', { service: draft }, `${draft.name} enregistré.`)
    if (result) setDraft(null)
  }

  return (
    <div className="stack">
      <p className="tiny muted">
        « Sans rendez-vous » : le service passe par la file. « Sur rendez-vous » : le client voit un
        bouton pour contacter le salon (la réservation en ligne n’est pas encore ouverte).
      </p>
      {view.servicesAll.map((service) => (
        <article key={service.id} className="queue-item">
          <header className="row-between">
            <div>
              <strong>{service.name}</strong>
              <div className="sub">
                {KIND_LABEL[service.kind]} · {service.priceMad} MAD · {service.durationMinutes} min ·{' '}
                {MODE_LABEL[service.mode]}
              </div>
            </div>
            <div className="queue-actions">
              <span className={`status-pill ${service.active ? 'ok' : 'neutral'}`}>
                {service.active ? 'Proposé' : 'Masqué'}
              </span>
              <button type="button" className="btn-ghost btn-small" onClick={() => setDraft(service)}>
                Modifier
              </button>
            </div>
          </header>
        </article>
      ))}

      {draft ? (
        <form className="panel stack" onSubmit={save}>
          <strong>{draft.id ? `Modifier ${draft.name}` : 'Nouveau service'}</strong>
          <label className="form-row">
            <span className="tiny muted">Nom</span>
            <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} required />
          </label>
          <div className="form-grid">
            <label className="form-row">
              <span className="tiny muted">Type (pour les filtres)</span>
              <select
                value={draft.kind}
                onChange={(e) => setDraft({ ...draft, kind: e.target.value as ServiceKind })}
              >
                {(Object.keys(KIND_LABEL) as ServiceKind[]).map((kind) => (
                  <option key={kind} value={kind}>
                    {KIND_LABEL[kind]}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-row">
              <span className="tiny muted">Prix (MAD)</span>
              <input
                type="number"
                min={0}
                value={draft.priceMad}
                onChange={(e) => setDraft({ ...draft, priceMad: Number(e.target.value) })}
                required
              />
            </label>
            <label className="form-row">
              <span className="tiny muted">Durée (min)</span>
              <input
                type="number"
                min={5}
                max={480}
                value={draft.durationMinutes}
                onChange={(e) => setDraft({ ...draft, durationMinutes: Number(e.target.value) })}
                required
              />
            </label>
            <label className="form-row">
              <span className="tiny muted">Mode</span>
              <select
                value={draft.mode}
                onChange={(e) => setDraft({ ...draft, mode: e.target.value as ServiceMode })}
              >
                {(Object.keys(MODE_LABEL) as ServiceMode[]).map((mode) => (
                  <option key={mode} value={mode}>
                    {MODE_LABEL[mode]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="check-row">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
            />
            Proposé aux clients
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
          Ajouter un service
        </button>
      )}
    </div>
  )
}
