import { useCallback, useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import {
  shouldShowSplash,
  SplashScreen,
} from './components/SplashScreen'
import { PlatformProvider } from './platform/client/PlatformProvider'
import { DemoKiosk, DemoKioskIndex } from './screens/demo/DemoKiosk'
import { ClientChooser } from './screens/client/ClientChooser'
import { DemoClientIndex, DemoRole } from './screens/demo/DemoRole'
import { DemoSlides } from './screens/demo/DemoSlides'
import { KioskApp } from './screens/kiosk/KioskApp'
import { KioskHub } from './screens/kiosk/KioskHub'
import { RolePortal } from './screens/RolePortal'
import { AppProvider } from './store/AppStore'

function LiveRoutes() {
  const [splash, setSplash] = useState(shouldShowSplash)
  const dismissSplash = useCallback(() => setSplash(false), [])

  return (
    <AppProvider mode="live">
      <PlatformProvider mode="live">
        <div className="app-root">
          {splash ? <SplashScreen onDone={dismissSplash} /> : null}
          <Routes>
            <Route path="/" element={<Navigate to="/client" replace />} />
            <Route path="/client" element={<ClientChooser />} />
            <Route path="/client/*" element={<Navigate to="/client" replace />} />
            <Route
              path="/clientm/*"
              element={<RolePortal role="client" audience="men" portalLabel="/clientm" />}
            />
            <Route
              path="/clientf/*"
              element={<RolePortal role="client" audience="women" portalLabel="/clientf" />}
            />
            <Route
              path="/admin/*"
              element={<RolePortal role="admin" portalLabel="/admin" />}
            />
            <Route
              path="/barber1/*"
              element={<RolePortal role="barber" portalLabel="/barber1" />}
            />
            <Route path="*" element={<Navigate to="/client" replace />} />
          </Routes>
        </div>
      </PlatformProvider>
    </AppProvider>
  )
}

function LiveKiosk({ hub = false }: { hub?: boolean }) {
  return (
    <PlatformProvider mode="live">
      {hub ? <KioskHub /> : <KioskApp />}
    </PlatformProvider>
  )
}

function DemoRoot() {
  return (
    <AppProvider mode="demo">
      <PlatformProvider mode="demo">
        <div className="app-root">
          <Outlet />
        </div>
      </PlatformProvider>
    </AppProvider>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/demo" element={<DemoRoot />}>
          <Route index element={<DemoSlides />} />
          <Route path="client/*" element={<DemoClientIndex />} />
          <Route path="clientm/*" element={<DemoRole role="client" audience="men" />} />
          <Route path="clientf/*" element={<DemoRole role="client" audience="women" />} />
          <Route path="barber/*" element={<DemoRole role="barber" />} />
          <Route path="admin/*" element={<DemoRole role="admin" />} />
          <Route path="borne" element={<DemoKioskIndex />} />
          <Route path="borne/:salonId" element={<DemoKiosk />} />
          <Route path="*" element={<Navigate to="/demo" replace />} />
        </Route>
        <Route path="/borne" element={<LiveKiosk hub />} />
        <Route path="/borne/:salonId" element={<LiveKiosk />} />
        <Route path="/*" element={<LiveRoutes />} />
      </Routes>
    </BrowserRouter>
  )
}
