import type { UserRole } from '../../types'

export const DEMO_HUB = '/demo'
export const DEMO_MENU = '/demo/menu'

export const DEMO_ROLE_PATH: Record<UserRole, string> = {
  client: '/demo/client',
  admin: '/demo/admin',
  barber: '/demo/barber',
}

export const DEMO_ROLE_LABEL: Record<UserRole, string> = {
  client: 'Client',
  barber: 'Coiffeur',
  admin: 'Gérant',
}
