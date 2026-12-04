import { useEffect, useState, type ReactNode } from 'react'
import { formatPhoneDisplay } from '../logic/phone'
import { useApp } from '../store/AppStore'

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

export function AppShell({
  title,
  subtitle,
  children,
  showAlert = false,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  showAlert?: boolean
}) {
  const { state, session, logout, dismissAlert, clearAccountNotification } =
    useApp()
  const time = useClock()

  const accountNotification =
    session?.role === 'client' && session.id
      ? state.notificationsByAccountId[session.id]
      : null
  const alertText = state.alert ?? (showAlert ? accountNotification : null)
  const isOkAlert = alertText?.includes('maintenant')
  const isComingSoon =
    alertText?.toLowerCase().includes('approche') ||
    alertText?.toLowerCase().includes('préparez')

  function closeAlert() {
    clearAccountNotification()
    dismissAlert()
  }

  return (
    <div className="app-screen">
      <header className="app-topbar">
        <span>{time}</span>
        <strong>{title}</strong>
        <span className="topbar-spacer" />
      </header>

      {showAlert && alertText && (
        <div
          className={`alert-banner ${isOkAlert ? 'ok' : ''} ${isComingSoon ? 'soon' : ''}`}
          role="alert"
        >
          <div>
            <strong>
              {isOkAlert
                ? 'Disponible'
                : isComingSoon
                  ? 'Votre tour approche'
                  : 'Notification'}
            </strong>
            <div className="tiny" style={{ marginTop: 4 }}>
              {alertText}
            </div>
          </div>
          <button type="button" onClick={closeAlert}>
            OK
          </button>
        </div>
      )}

      <div className="app-content">
        {session && (
          <div className="session-bar">
            <div>
              <strong>{session.name}</strong>
              <div className="tiny muted">
                {formatPhoneDisplay(session.phone)}
                {subtitle ? ` · ${subtitle}` : ''}
              </div>
            </div>
            <button
              type="button"
              className="btn-ghost session-logout"
              onClick={logout}
            >
              Déconnexion
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}
