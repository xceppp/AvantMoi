import { useCallback, useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import {
  shouldShowSplash,
  SplashScreen,
} from './components/SplashScreen'
import { DemoMenu } from './screens/demo/DemoMenu'
import { DemoRole } from './screens/demo/DemoRole'
import { DemoSlides } from './screens/demo/DemoSlides'
import { RolePortal } from './screens/RolePortal'
import { AppProvider } from './store/AppStore'

function LiveRoutes() {
  const [splash, setSplash] = useState(shouldShowSplash)
  const dismissSplash = useCallback(() => setSplash(false), [])

  return (
    <AppProvider mode="live">
      <div className="app-root">
        {splash ? <SplashScreen onDone={dismissSplash} /> : null}
        <Routes>
          <Route path="/" element={<Navigate to="/client" replace />} />
          <Route
            path="/client/*"
            element={<RolePortal role="client" portalLabel="/client" />}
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
    </AppProvider>
  )
}

function DemoRoot() {
  return (
    <AppProvider mode="demo">
      <div className="app-root">
        <Outlet />
      </div>
    </AppProvider>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/demo" element={<DemoRoot />}>
          <Route index element={<DemoSlides />} />
          <Route path="menu" element={<DemoMenu />} />
          <Route path="client/*" element={<DemoRole role="client" />} />
          <Route path="barber/*" element={<DemoRole role="barber" />} />
          <Route path="admin/*" element={<DemoRole role="admin" />} />
          <Route path="*" element={<Navigate to="/demo" replace />} />
        </Route>
        <Route path="/*" element={<LiveRoutes />} />
      </Routes>
    </BrowserRouter>
  )
}
