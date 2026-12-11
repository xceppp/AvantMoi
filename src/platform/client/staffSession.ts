import { useStoredValue } from './PlatformProvider'

export type StaffRole = 'staff' | 'manager'

export interface StaffSessionInfo {
  token: string
  role: StaffRole
  salonId: string
  salonName: string
  personId: string
  name: string
}

export function useStaffSession(role: StaffRole) {
  return useStoredValue<StaffSessionInfo>(`session:${role}`)
}
