import { useEffect } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { useStoredValue } from '../../platform/client/PlatformProvider'
import { DEMO_KIOSK_KEYS } from '../../platform/seed'
import { KioskApp } from '../kiosk/KioskApp'
import { DemoChrome, useDemoSalon } from './DemoChrome'
import { demoKioskPath } from './demoPaths'

/** En démonstration, la tablette est déjà associée au salon. */
export function DemoKiosk() {
  const { salonId = '' } = useParams()
  const [, setDemoSalon] = useDemoSalon()
  const [key, setKey] = useStoredValue<string>(`kiosk-key:${salonId}`)
  const expected = DEMO_KIOSK_KEYS[salonId]

  useEffect(() => {
    if (expected && key !== expected) setKey(expected)
    if (expected) setDemoSalon(salonId)
  }, [expected, key, salonId, setDemoSalon, setKey])

  if (!expected) return <Navigate to="/demo" replace />
  if (key !== expected) return <div className="portal-loading">Ouverture de la borne…</div>
  return <KioskApp key={salonId} chrome={<DemoChrome active="kiosk" />} />
}

export function DemoKioskIndex() {
  const [salonId] = useDemoSalon()
  return <Navigate to={demoKioskPath(salonId)} replace />
}
