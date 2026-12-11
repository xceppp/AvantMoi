import { createContext, useContext } from 'react'
import type { SalonCategory, ServiceKind } from '../../platform/types'

/** /clientm (hommes) et /clientf (femmes) : deux espaces séparés. */
export type ClientAudience = 'men' | 'women'

export const AUDIENCE: Record<
  ClientAudience,
  {
    slug: 'clientm' | 'clientf'
    label: string
    directoryTitle: string
    categories: SalonCategory[]
    kinds: ServiceKind[]
  }
> = {
  men: {
    slug: 'clientm',
    label: 'Hommes',
    directoryTitle: 'Barbershops',
    categories: ['barbershop', 'mixed'],
    kinds: ['coupe', 'barbe'],
  },
  women: {
    slug: 'clientf',
    label: 'Femmes',
    directoryTitle: 'Coiffure femme',
    categories: ['women', 'mixed'],
    kinds: ['coupe', 'brushing', 'coloration'],
  },
}

export const ClientAudienceContext = createContext<ClientAudience | null>(null)

export function useClientAudience(): ClientAudience {
  return useContext(ClientAudienceContext) ?? 'men'
}

export function audienceBase(audience: ClientAudience, demo: boolean) {
  return `${demo ? '/demo' : ''}/${AUDIENCE[audience].slug}`
}
