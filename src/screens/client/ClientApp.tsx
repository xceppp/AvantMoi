import { Route, Routes } from 'react-router-dom'
import { AppShell } from '../../components/AppShell'
import { MyPlaceContext, useMyPlace } from '../../platform/client/useMyPlace'
import { useApp } from '../../store/AppStore'
import { ClientDiscover } from './ClientDiscover'
import { ClientHistory } from './ClientHistory'
import { ClientProfile } from './ClientProfile'
import { MyPlace } from './salons/MyPlace'
import { SalonPage } from './salons/SalonPage'
import { SalonService } from './salons/SalonService'

function ClientHome() {
  const { state } = useApp()
  if (state.clientStep === 'history') return <ClientHistory />
  if (state.clientStep === 'profile') return <ClientProfile />
  return <ClientDiscover />
}

const HOME_TITLE = {
  history: 'Mes coupes',
  profile: 'Mon profil',
} as const

export function ClientApp() {
  const { state } = useApp()
  const myPlace = useMyPlace()
  const homeTitle =
    state.clientStep === 'history' || state.clientStep === 'profile'
      ? HOME_TITLE[state.clientStep]
      : 'Menu'

  return (
    <MyPlaceContext.Provider value={myPlace}>
      <Routes>
        <Route
          path="salon/:salonId"
          element={
            <AppShell title="Salon">
              <SalonPage />
            </AppShell>
          }
        />
        <Route
          path="salon/:salonId/:serviceId"
          element={
            <AppShell title="Votre attente">
              <SalonService />
            </AppShell>
          }
        />
        <Route
          path="place"
          element={
            <AppShell title="Ma place">
              <MyPlace />
            </AppShell>
          }
        />
        <Route
          path="*"
          element={
            <AppShell title={homeTitle} showAlert>
              <ClientHome />
            </AppShell>
          }
        />
      </Routes>
    </MyPlaceContext.Provider>
  )
}
