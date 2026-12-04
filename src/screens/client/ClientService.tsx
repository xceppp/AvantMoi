import { useApp } from '../../store/AppStore'

export function ClientService() {
  const { state, selectService, setClientStep } = useApp()

  return (
    <>
      <button
        type="button"
        className="btn-ghost back-btn"
        onClick={() => setClientStep('home')}
      >
        ← Retour
      </button>
      <p className="eyebrow">Étape 1</p>
      <h1>Quel service ?</h1>
      <p className="lead">Choisissez la prestation pour estimer l’attente.</p>

      <div className="stack">
        {state.services.map((service) => (
          <button
            key={service.id}
            type="button"
            className="service-option"
            onClick={() => selectService(service.id)}
          >
            <span>
              <strong>{service.name}</strong>
              <span className="tiny muted">
                Durée moyenne ~{service.durationMinutes} min
              </span>
            </span>
            <span aria-hidden>→</span>
          </button>
        ))}
      </div>
    </>
  )
}
