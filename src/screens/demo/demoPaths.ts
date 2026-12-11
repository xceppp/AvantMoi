import { ATLAS_ID, DEMO_PHONES, LINA_ID } from '../../platform/seed'

export const DEMO_HUB = '/demo'

export type DemoRoleId = 'client' | 'admin' | 'barber' | 'kiosk'

export const DEMO_ROLE_PATH: Record<DemoRoleId, string> = {
  client: '/demo/client',
  admin: '/demo/admin',
  barber: '/demo/barber',
  kiosk: '/demo/borne',
}

export const DEMO_ROLE_LABEL: Record<DemoRoleId, string> = {
  client: 'Client',
  barber: 'Coiffeur',
  admin: 'Gérant',
  kiosk: 'Borne d’accueil',
}

export const DEMO_SALONS = [
  { id: ATLAS_ID, label: 'Atlas' },
  { id: LINA_ID, label: 'Salon Lina' },
] as const

/** Personnages connectés automatiquement selon le salon choisi. */
export const DEMO_PERSONA_PHONE: Record<string, { manager: string; staff: string }> = {
  [ATLAS_ID]: { manager: DEMO_PHONES.atlasManager, staff: DEMO_PHONES.youssef },
  [LINA_ID]: { manager: DEMO_PHONES.linaManager, staff: DEMO_PHONES.sara },
}

export function demoKioskPath(salonId: string) {
  return `${DEMO_ROLE_PATH.kiosk}/${salonId}`
}
