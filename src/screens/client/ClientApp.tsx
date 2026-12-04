import { AppShell } from '../../components/AppShell'
import { useApp } from '../../store/AppStore'
import { ClientCompare } from './ClientCompare'
import { ClientDone } from './ClientDone'
import { ClientHistory } from './ClientHistory'
import { ClientHome } from './ClientHome'
import { ClientService } from './ClientService'
import { ClientTicket } from './ClientTicket'

export function ClientApp() {
  const { state } = useApp()

  let screen = <ClientHome />
  if (state.clientStep === 'service') screen = <ClientService />
  if (state.clientStep === 'compare') screen = <ClientCompare />
  if (state.clientStep === 'ticket') screen = <ClientTicket />
  if (state.clientStep === 'done') screen = <ClientDone />
  if (state.clientStep === 'history') screen = <ClientHistory />

  return (
    <AppShell title="AvantMoi" subtitle="Espace client" showAlert>
      {screen}
    </AppShell>
  )
}
