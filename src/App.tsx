import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RolePortal } from './screens/RolePortal'

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-root">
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
    </BrowserRouter>
  )
}
