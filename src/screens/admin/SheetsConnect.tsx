import { useEffect, useRef, useState } from 'react'
import {
  DEFAULT_SHEETS_URL,
  loadSheetsConfig,
  type SheetsConfig,
} from '../../services/googleSheets'
import { useApp } from '../../store/AppStore'

export function SheetsConnect() {
  const { configureSheetsUrl, syncNow } = useApp()
  const [config, setConfig] = useState<SheetsConfig>(() => loadSheetsConfig())
  const [url, setUrl] = useState(config.webAppUrl || DEFAULT_SHEETS_URL)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const autoDone = useRef(false)

  useEffect(() => {
    const refresh = () => {
      const next = loadSheetsConfig()
      setConfig(next)
      if (next.webAppUrl) setUrl(next.webAppUrl)
    }
    window.addEventListener('avantmoi-sheets-config', refresh)
    return () => window.removeEventListener('avantmoi-sheets-config', refresh)
  }, [])

  // Auto-connect + first sync with the integrated Sheet URL
  useEffect(() => {
    if (autoDone.current) return
    autoDone.current = true
    const target = loadSheetsConfig().webAppUrl || DEFAULT_SHEETS_URL
    setUrl(target)
    setBusy(true)
    void (async () => {
      const linked = await configureSheetsUrl(target)
      if (!linked.ok) {
        setError(linked.error)
        setBusy(false)
        return
      }
      const synced = await syncNow()
      setConfig(loadSheetsConfig())
      setBusy(false)
      if (!synced.ok) {
        setError(synced.error)
        return
      }
      setMessage('Google Sheet lié et synchronisé.')
    })()
  }, [configureSheetsUrl, syncNow])

  async function onSave(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    setError(null)
    const result = await configureSheetsUrl(url)
    setBusy(false)
    setConfig(loadSheetsConfig())
    if (!result.ok) {
      setError(result.error)
      return
    }
    setMessage('Google Sheet connecté. Les actions sont synchronisées.')
  }

  async function onSync() {
    setBusy(true)
    setMessage(null)
    setError(null)
    const result = await syncNow()
    setBusy(false)
    setConfig(loadSheetsConfig())
    if (!result.ok) {
      setError(result.error)
      return
    }
    setMessage('Synchronisation envoyée (Clients, Coiffeurs, Tickets, Journal).')
  }

  const connected = Boolean(config.webAppUrl)

  return (
    <section className="stack">
      <h2>Google Sheet</h2>
      <div className="panel stack">
        <div className="row-between">
          <strong>Registre cloud</strong>
          <span className={`status-pill ${connected ? 'ok' : 'neutral'}`}>
            {connected ? 'Connecté' : 'Non connecté'}
          </span>
        </div>
        <p className="tiny muted" style={{ margin: 0 }}>
          Toutes les actions (clients, tickets, coiffeurs, walk-ins, appels,
          annulations) sont listées dans la feuille : onglets Clients, Barbers,
          Tickets, ActivityLog.
        </p>

        <form className="stack" onSubmit={onSave}>
          <label className="form-row">
            <span className="tiny muted">URL Web App Google</span>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
            />
          </label>
          <div className="barber-actions">
            <button type="submit" className="btn" disabled={busy}>
              Enregistrer & tester
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={busy || !connected}
              onClick={onSync}
            >
              Sync maintenant
            </button>
          </div>
        </form>

        {config.lastOkAt && (
          <p className="tiny muted" style={{ margin: 0 }}>
            Dernier OK :{' '}
            {new Intl.DateTimeFormat('fr-MA', {
              dateStyle: 'short',
              timeStyle: 'short',
            }).format(config.lastOkAt)}
          </p>
        )}
        {config.lastError && (
          <p className="form-error">Dernière erreur : {config.lastError}</p>
        )}
        {error && <p className="form-error">{error}</p>}
        {message && <p className="form-ok">{message}</p>}

        <details className="rule-box">
          <summary>Comment connecter (2 min)</summary>
          <ol className="tiny" style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            <li>Créez une Google Sheet vide</li>
            <li>
              Extensions → Apps Script → collez{' '}
              <code>google-apps-script/Code.gs</code>
            </li>
            <li>
              Déployer → Nouvelle deployment → Application Web → Exécuter en
              tant que moi → Accès : Tout le monde
            </li>
            <li>Copiez l’URL se terminant par <code>/exec</code> ici</li>
          </ol>
        </details>
      </div>
    </section>
  )
}
