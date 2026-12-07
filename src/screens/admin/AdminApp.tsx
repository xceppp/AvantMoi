import { useEffect, useMemo, useState } from 'react'
import { AppShell } from '../../components/AppShell'
import { PhoneField } from '../../components/PhoneField'
import { QUEUE_RULE_FR } from '../../data/seed'
import {
  barberRating,
  FEEDBACK_LABEL,
  formatRating,
} from '../../logic/feedback'
import { formatPhoneDisplay } from '../../logic/phone'
import { describePreference, waitingTickets } from '../../logic/queue'
import { liveRemainingMinutes } from '../../logic/time'
import { DemoQueueNote } from '../demo/DemoChrome'
import { useApp } from '../../store/AppStore'
import type { Service, TicketPreference } from '../../types'

type AdminTab = 'queue' | 'avis' | 'menu' | 'team' | 'walkin' | 'settings'

const TABS: { id: AdminTab; label: string }[] = [
  { id: 'queue', label: 'File' },
  { id: 'avis', label: 'Avis' },
  { id: 'menu', label: 'Menu' },
  { id: 'team', label: 'Équipe' },
  { id: 'walkin', label: 'Walk-in' },
  { id: 'settings', label: 'Réglages' },
]

function formatFeedbackDate(ts: number) {
  return new Intl.DateTimeFormat('fr-MA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(ts)
}

const emptyServiceForm = {
  name: '',
  durationMinutes: '25',
  priceMad: '50',
}

export function AdminApp() {
  const {
    state,
    createBarberAccount,
    setBarberActive,
    upsertService,
    setServiceActive,
    addWalkIn,
    markAbsentOrSkip,
    markFeedbackRead,
    toggleRuleInfo,
    clearQueue,
    demoMode,
  } = useApp()

  const [tab, setTab] = useState<AdminTab>('queue')
  const [barberName, setBarberName] = useState('')
  const [barberPhone, setBarberPhone] = useState('')
  const [createError, setCreateError] = useState<string | null>(null)
  const [createOk, setCreateOk] = useState<string | null>(null)

  const [serviceForm, setServiceForm] = useState(emptyServiceForm)
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null)
  const [serviceError, setServiceError] = useState<string | null>(null)
  const [serviceOk, setServiceOk] = useState<string | null>(null)

  const [walkInName, setWalkInName] = useState('')
  const [walkInPref, setWalkInPref] =
    useState<TicketPreference>('first_available')
  const [walkInBarber, setWalkInBarber] = useState(
    state.barbers.find((b) => b.active)?.id ?? '',
  )
  const [walkInService, setWalkInService] = useState(
    state.services.find((s) => s.active)?.id ?? state.services[0]?.id ?? '',
  )
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const queue = useMemo(
    () =>
      waitingTickets(state.tickets).filter(
        (t) => t.status === 'waiting' || t.status === 'called',
      ),
    [state.tickets],
  )

  const activeBarbers = state.barbers.filter((b) => b.active)
  const activeServices = state.services.filter((s) => s.active)
  const unreadFeedbacks = state.feedbacks.filter((f) => !f.readByAdmin).length
  const servingCount = activeBarbers.filter(
    (b) => b.workStatus === 'serving',
  ).length
  const availableCount = activeBarbers.filter(
    (b) => b.workStatus === 'available',
  ).length
  const sortedFeedbacks = useMemo(
    () =>
      [...state.feedbacks].sort((a, b) => b.createdAt - a.createdAt),
    [state.feedbacks],
  )

  function onCreateBarber(e: React.FormEvent) {
    e.preventDefault()
    setCreateOk(null)
    const result = createBarberAccount({
      name: barberName,
      phone: barberPhone,
    })
    if (!result.ok) {
      setCreateError(result.error)
      return
    }
    setCreateError(null)
    setCreateOk(
      `Compte créé. Connexion coiffeur : ${formatPhoneDisplay(barberPhone)}.`,
    )
    setBarberName('')
    setBarberPhone('')
  }

  function startEditService(service: Service) {
    setEditingServiceId(service.id)
    setServiceForm({
      name: service.name,
      durationMinutes: String(service.durationMinutes),
      priceMad: String(service.priceMad),
    })
    setServiceError(null)
    setServiceOk(null)
  }

  function resetServiceForm() {
    setEditingServiceId(null)
    setServiceForm(emptyServiceForm)
    setServiceError(null)
  }

  function onSaveService(e: React.FormEvent) {
    e.preventDefault()
    setServiceOk(null)
    const result = upsertService({
      id: editingServiceId ?? undefined,
      name: serviceForm.name,
      durationMinutes: Number(serviceForm.durationMinutes),
      priceMad: Number(serviceForm.priceMad),
    })
    if (!result.ok) {
      setServiceError(result.error)
      return
    }
    setServiceError(null)
    setServiceOk(
      editingServiceId ? 'Service mis à jour.' : 'Service ajouté au menu.',
    )
    resetServiceForm()
  }

  return (
    <AppShell title="Admin salon" subtitle="Gérant">
      <div className="screen-enter admin-page">
        <header className="admin-hero">
          <p className="eyebrow">{state.salon.city} · Espace gérant</p>
          <h1>{state.salon.name}</h1>
          <p className="lead">
            File, menu, équipe et walk-ins — pilotez le salon depuis ici.
          </p>
        </header>

        <div className="admin-stats" role="group" aria-label="Vue salon">
          <div className="admin-stat">
            <span className="tiny muted">En file</span>
            <strong>{queue.length}</strong>
          </div>
          <div className="admin-stat">
            <span className="tiny muted">Libres</span>
            <strong>{availableCount}</strong>
          </div>
          <div className="admin-stat">
            <span className="tiny muted">En service</span>
            <strong>{servingCount}</strong>
          </div>
          <div className="admin-stat">
            <span className="tiny muted">Menu</span>
            <strong>{activeServices.length}</strong>
          </div>
        </div>

        <div className="admin-tabs" role="tablist" aria-label="Admin">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              className={`admin-tab ${tab === item.id ? 'active' : ''}`}
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
            >
              {item.label}
              {item.id === 'queue' && queue.length > 0 ? (
                <span className="admin-tab-count">{queue.length}</span>
              ) : null}
              {item.id === 'avis' && unreadFeedbacks > 0 ? (
                <span className="admin-tab-count">{unreadFeedbacks}</span>
              ) : null}
            </button>
          ))}
        </div>

        {tab === 'avis' && (
          <section className="admin-section">
            <div className="admin-section-head">
              <h2>Avis & réclamations</h2>
              <span className="tiny muted">
                {unreadFeedbacks > 0
                  ? `${unreadFeedbacks} non lu${unreadFeedbacks > 1 ? 's' : ''}`
                  : 'À jour'}
              </span>
            </div>

            {sortedFeedbacks.length === 0 ? (
              <div className="admin-empty">
                Aucun avis pour le moment. Les clients pourront noter la coupe
                ou envoyer une réclamation après le service.
              </div>
            ) : (
              <ul className="admin-team-list">
                {sortedFeedbacks.map((item) => (
                  <li
                    key={item.id}
                    className={`admin-team-card feedback-admin-card ${item.kind}`}
                  >
                    <div className="admin-team-main">
                      <div>
                        <strong>{FEEDBACK_LABEL[item.kind]}</strong>
                        <p className="tiny muted">
                          {item.clientLabel}
                          {item.barberName ? ` · ${item.barberName}` : ''}
                        </p>
                        {item.comment ? (
                          <p className="feedback-admin-comment">{item.comment}</p>
                        ) : (
                          <p className="tiny muted">Sans commentaire</p>
                        )}
                        <p className="tiny muted">
                          {formatFeedbackDate(item.createdAt)}
                        </p>
                      </div>
                      <span
                        className={`status-pill ${
                          item.kind === 'good'
                            ? 'ok'
                            : item.kind === 'reclamation'
                              ? 'wait'
                              : 'neutral'
                        }`}
                      >
                        {item.readByAdmin ? 'Lu' : 'Nouveau'}
                      </span>
                    </div>
                    {!item.readByAdmin && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => markFeedbackRead(item.id)}
                      >
                        Marquer comme lu
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {tab === 'queue' && (
          <section className="admin-section">
            <div className="admin-section-head">
              <h2>{demoMode ? 'File de démonstration' : 'File d’attente'}</h2>
              <span className="tiny muted">
                {queue.length === 0
                  ? 'Vide'
                  : `${queue.length} ticket${queue.length > 1 ? 's' : ''}`}
              </span>
            </div>
            <DemoQueueNote />

            {queue.length === 0 ? (
              <div className="admin-empty">
                Aucun ticket en attente. Les places app et walk-ins
                apparaîtront ici.
              </div>
            ) : (
              <ul className="admin-queue-list">
                {queue.map((ticket, index) => {
                  const service =
                    state.services.find((s) => s.id === ticket.serviceId)
                      ?.name ?? 'Service'
                  return (
                    <li key={ticket.id} className="admin-queue-item">
                      <div className="admin-queue-rank" aria-hidden>
                        {index + 1}
                      </div>
                      <div className="admin-queue-body">
                        <div className="admin-queue-top">
                          <strong>{ticket.label}</strong>
                          <span
                            className={`status-pill ${
                              ticket.status === 'called' ? 'wait' : 'neutral'
                            }`}
                          >
                            {ticket.status === 'called'
                              ? 'Appelé'
                              : 'En attente'}
                          </span>
                        </div>
                        <p className="tiny muted">
                          {service} · {describePreference(ticket, state.barbers)}
                        </p>
                        <p className="tiny muted">
                          {ticket.source === 'app' ? 'Via app' : 'Walk-in'}
                          {ticket.phone
                            ? ` · ${formatPhoneDisplay(ticket.phone)}`
                            : ''}
                        </p>
                      </div>
                      {ticket.status === 'waiting' && (
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => markAbsentOrSkip(ticket.id)}
                        >
                          Retirer
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )}

        {tab === 'menu' && (
          <section className="admin-section">
            <div className="admin-section-head">
              <h2>Menu & prix</h2>
              <span className="tiny muted">
                {activeServices.length} actif
                {activeServices.length > 1 ? 's' : ''}
              </span>
            </div>

            {state.services.length === 0 ? (
              <div className="admin-empty">
                Aucun service. Ajoutez coupe, barbe ou soin pour le menu client.
              </div>
            ) : (
              <ul className="admin-team-list">
                {state.services.map((service) => (
                  <li key={service.id} className="admin-team-card">
                    <div className="admin-team-main">
                      <div>
                        <strong>{service.name}</strong>
                        <p className="tiny muted">
                          {service.priceMad} MAD · ~
                          {service.durationMinutes} min
                        </p>
                      </div>
                      <span
                        className={`status-pill ${
                          service.active ? 'ok' : 'neutral'
                        }`}
                      >
                        {service.active ? 'Au menu' : 'Retiré'}
                      </span>
                    </div>
                    <div className="admin-menu-actions">
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => startEditService(service)}
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        className={
                          service.active ? 'btn-danger' : 'btn-secondary'
                        }
                        onClick={() =>
                          setServiceActive(service.id, !service.active)
                        }
                      >
                        {service.active ? 'Retirer' : 'Remettre'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="admin-block">
              <h3 className="admin-block-title">
                {editingServiceId ? 'Modifier le service' : 'Nouveau service'}
              </h3>
              <form className="stack" onSubmit={onSaveService}>
                <label className="form-row">
                  <span className="tiny muted">Nom</span>
                  <input
                    value={serviceForm.name}
                    onChange={(e) =>
                      setServiceForm((f) => ({ ...f, name: e.target.value }))
                    }
                    placeholder="Ex. Coupe homme"
                    required
                  />
                </label>
                <div className="admin-menu-fields">
                  <label className="form-row">
                    <span className="tiny muted">Durée (min)</span>
                    <input
                      type="number"
                      min={5}
                      step={5}
                      value={serviceForm.durationMinutes}
                      onChange={(e) =>
                        setServiceForm((f) => ({
                          ...f,
                          durationMinutes: e.target.value,
                        }))
                      }
                      required
                    />
                  </label>
                  <label className="form-row">
                    <span className="tiny muted">Prix (MAD)</span>
                    <input
                      type="number"
                      min={0}
                      step={5}
                      value={serviceForm.priceMad}
                      onChange={(e) =>
                        setServiceForm((f) => ({
                          ...f,
                          priceMad: e.target.value,
                        }))
                      }
                      required
                    />
                  </label>
                </div>
                {serviceError && <p className="form-error">{serviceError}</p>}
                {serviceOk && <p className="form-ok">{serviceOk}</p>}
                <div className="admin-menu-actions">
                  {editingServiceId ? (
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={resetServiceForm}
                    >
                      Annuler
                    </button>
                  ) : null}
                  <button type="submit" className="btn">
                    {editingServiceId ? 'Enregistrer' : 'Ajouter au menu'}
                  </button>
                </div>
              </form>
            </div>
          </section>
        )}

        {tab === 'team' && (
          <section className="admin-section">
            <div className="admin-section-head">
              <h2>Équipe</h2>
              <button
                type="button"
                className="btn-ghost"
                onClick={toggleRuleInfo}
              >
                {state.showRuleInfo ? 'Masquer règle' : 'Règle de file'}
              </button>
            </div>

            {state.showRuleInfo && (
              <div className="admin-rule">{QUEUE_RULE_FR}</div>
            )}

            <ul className="admin-team-list">
              {state.barbers.map((barber) => {
                const rating = barberRating(state.feedbacks, barber.id)
                return (
                <li key={barber.id} className="admin-team-card">
                  <div className="admin-team-main">
                    <div>
                      <strong>{barber.name}</strong>
                      <p className="tiny muted">
                        {formatPhoneDisplay(barber.phone)}
                      </p>
                      <p className="tiny muted">
                        Note {formatRating(rating.average)}
                        {rating.count > 0
                          ? ` · ${rating.count} avis`
                          : ' · aucun avis'}
                      </p>
                      <p className="tiny muted">
                        {barber.workStatus === 'serving'
                          ? `En service · ~${liveRemainingMinutes(barber, now)} min`
                          : barber.workStatus === 'available'
                            ? 'Disponible'
                            : 'Hors service'}
                      </p>
                    </div>
                    <span
                      className={`status-pill ${
                        barber.active ? 'ok' : 'neutral'
                      }`}
                    >
                      {barber.active ? 'Actif' : 'Inactif'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={
                      barber.active ? 'btn-danger' : 'btn-secondary'
                    }
                    onClick={() => setBarberActive(barber.id, !barber.active)}
                  >
                    {barber.active ? 'Désactiver' : 'Réactiver'}
                  </button>
                </li>
                )
              })}
            </ul>

            <div className="admin-block">
              <h3 className="admin-block-title">Nouveau coiffeur</h3>
              <form className="stack" onSubmit={onCreateBarber}>
                <label className="form-row">
                  <span className="tiny muted">Nom</span>
                  <input
                    value={barberName}
                    onChange={(e) => setBarberName(e.target.value)}
                    placeholder="Nom du coiffeur"
                    required
                  />
                </label>
                <label className="form-row">
                  <span className="tiny muted">Numéro de connexion</span>
                  <PhoneField onChange={setBarberPhone} />
                </label>
                {createError && <p className="form-error">{createError}</p>}
                {createOk && <p className="form-ok">{createOk}</p>}
                <button type="submit" className="btn">
                  Créer le compte
                </button>
              </form>
            </div>
          </section>
        )}

        {tab === 'walkin' && (
          <section className="admin-section">
            <div className="admin-section-head">
              <h2>Walk-in</h2>
              <span className="tiny muted">Ajout sans app</span>
            </div>

            <div className="admin-block">
              <label className="form-row">
                <span className="tiny muted">Nom du client</span>
                <input
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="Prénom"
                />
              </label>
              <label className="form-row">
                <span className="tiny muted">Service</span>
                <select
                  value={walkInService}
                  onChange={(e) => setWalkInService(e.target.value)}
                >
                  {(activeServices.length > 0
                    ? activeServices
                    : state.services
                  ).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} · {s.priceMad} MAD
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-row">
                <span className="tiny muted">Préférence</span>
                <select
                  value={walkInPref}
                  onChange={(e) =>
                    setWalkInPref(e.target.value as TicketPreference)
                  }
                >
                  <option value="first_available">Premier disponible</option>
                  <option value="usual">Coiffeur précis</option>
                </select>
              </label>
              {walkInPref === 'usual' && (
                <label className="form-row">
                  <span className="tiny muted">Coiffeur</span>
                  <select
                    value={walkInBarber}
                    onChange={(e) => setWalkInBarber(e.target.value)}
                  >
                    {activeBarbers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                type="button"
                className="btn"
                disabled={!walkInName.trim() || !walkInService}
                onClick={() => {
                  addWalkIn(
                    walkInName,
                    walkInPref,
                    walkInBarber,
                    walkInService,
                  )
                  setWalkInName('')
                  setTab('queue')
                }}
              >
                Ajouter à la file
              </button>
            </div>
          </section>
        )}

        {tab === 'settings' && (
          <section className="admin-section">
            <div className="admin-section-head">
              <h2>Réglages</h2>
            </div>

            <div className="admin-block soft">
              <h3 className="admin-block-title">Règle de file</h3>
              <p className="admin-help">{QUEUE_RULE_FR}</p>
            </div>

            <div className="admin-block">
              <h3 className="admin-block-title">Salon</h3>
              <dl className="admin-fields">
                <div>
                  <dt>Nom</dt>
                  <dd>{state.salon.name}</dd>
                </div>
                <div>
                  <dt>Ville</dt>
                  <dd>{state.salon.city}</dd>
                </div>
                <div>
                  <dt>Menu</dt>
                  <dd>
                    {activeServices.length === 0
                      ? 'Aucun service actif'
                      : activeServices
                          .map((s) => `${s.name} (${s.priceMad} MAD)`)
                          .join(' · ')}
                  </dd>
                </div>
              </dl>
            </div>

            <button
              type="button"
              className="admin-danger-btn"
              onClick={() => {
                if (
                  window.confirm(
                    'Vider toute la file et libérer les coiffeurs ?',
                  )
                ) {
                  clearQueue()
                  setTab('queue')
                }
              }}
            >
              Vider la file
            </button>
          </section>
        )}
      </div>
    </AppShell>
  )
}
