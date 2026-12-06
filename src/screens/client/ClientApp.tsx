import { AppShell } from '../../components/AppShell'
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
  const { state } = useApp()

  let screen = <ClientDiscover />
  if (state.clientStep === 'home') screen = <ClientHome />
  if (state.clientStep === 'service') screen = <ClientService />
  if (state.clientStep === 'compare') screen = <ClientCompare />
  if (state.clientStep === 'ticket') screen = <ClientTicket />
  if (state.clientStep === 'done') screen = <ClientDone />
  if (state.clientStep === 'history') screen = <ClientHistory />
  if (state.clientStep === 'profile') screen = <ClientProfile />

  return (
    <AppShell title={STEP_TITLE[state.clientStep]} showAlert>
      {screen}
    </AppShell>
  )
}
