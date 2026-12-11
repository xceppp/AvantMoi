import type { TrailStep } from '../../../components/StepTrail'
import { usePlatform } from '../../../platform/client/PlatformProvider'
import { audienceBase, useClientAudience } from '../audience'

export function useClientBase() {
  const { mode } = usePlatform()
  return audienceBase(useClientAudience(), mode === 'demo')
}

/** Parcours client : du choix du salon jusqu’au fauteuil. */
export const CLIENT_STEPS: TrailStep[] = [
  { label: 'Salon', icon: 'salon' },
  { label: 'Service', icon: 'scissors' },
  { label: 'Attente', icon: 'clock' },
  { label: 'Ma place', icon: 'ticket' },
  { label: 'Au salon', icon: 'check' },
]
