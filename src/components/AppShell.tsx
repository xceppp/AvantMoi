import type { ReactNode } from 'react'
import { useApp } from '../store/AppStore'
import { StaffProfile } from './StaffProfile'
import { TopbarBrand } from './TopbarBrand'

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export function AppShell({
  title: _title,
  subtitle: _subtitle,
  children,
  showAlert = false,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  showAlert?: boolean
}) {
  const {
    state,
    session,
    dismissAlert,
    clearAccountNotification,
    openAccountProfile,
  } = useApp()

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

  const showStaffProfile =
    !!session &&
    session.role !== 'client' &&
    state.showAccountProfile

  const profileOpen =
    state.showAccountProfile ||
    (session?.role === 'client' && state.clientStep === 'profile')

  return (
    <div className="app-screen">
      <header className="app-topbar">
        {session && !profileOpen ? (
          <button
            type="button"
            className="profile-dot"
            onClick={() => openAccountProfile('overview')}
            aria-label="Mon profil"
            title="Mon profil"
          >
            <span aria-hidden>{initials(session.name)}</span>
          </button>
        ) : (
          <span className="topbar-spacer" />
        )}
        <TopbarBrand />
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
        {showStaffProfile ? <StaffProfile /> : children}
      </div>
    </div>
  )
}
