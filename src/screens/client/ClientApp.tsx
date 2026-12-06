import { useEffect } from 'react'
import { AppShell } from '../../components/AppShell'
import { findOpenTicket } from '../../logic/shops'
import { useApp } from '../../store/AppStore'
import { ClientCompare } from './ClientCompare'
import { ClientDiscover } from './ClientDiscover'
import { ClientDone } from './ClientDone'
import { ClientHistory } from './ClientHistory'
import { ClientHome } from './ClientHome'
import { ClientProfile } from './ClientProfile'
import { ClientService } from './ClientService'
import { ClientTicket } from './ClientTicket'

const STEP_TITLE = {
  discover: 'Menu',
  home: 'Quelle coupe ?',
  service: 'Quelle coupe ?',
  compare: 'Votre attente',
  ticket: 'Ma place',
  done: 'Terminé',
  history: 'Mes coupes',
  profile: 'Mon profil',
} as const

export function ClientApp() {
  const { state, session, focusMyTicket } = useApp()
  const openTicket = findOpenTicket(state, session?.id ?? null)

  useEffect(() => {
    if (
      openTicket &&
      (state.clientStep === 'discover' ||
        state.clientStep === 'home' ||
        state.clientStep === 'service' ||
        state.clientStep === 'compare')
    ) {
      focusMyTicket()
    }
  }, [focusMyTicket, openTicket, state.clientStep])

  let screen = <ClientDiscover />
  if (openTicket && state.clientStep === 'ticket') screen = <ClientTicket />
  else if (openTicket && state.clientStep === 'history')
    screen = <ClientHistory />
  else if (openTicket && state.clientStep === 'profile')
    screen = <ClientProfile />
  else if (openTicket) screen = <ClientTicket />
  else if (state.clientStep === 'home') screen = <ClientHome />
  else if (state.clientStep === 'service') screen = <ClientService />
  else if (state.clientStep === 'compare') screen = <ClientCompare />
  else if (state.clientStep === 'ticket') screen = <ClientTicket />
  else if (state.clientStep === 'done') screen = <ClientDone />
  else if (state.clientStep === 'history') screen = <ClientHistory />
  else if (state.clientStep === 'profile') screen = <ClientProfile />

  return (
    <AppShell title={STEP_TITLE[state.clientStep]} showAlert>
      {screen}
    </AppShell>
  )
}
