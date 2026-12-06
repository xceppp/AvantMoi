import { LIVE_SHOP_ID } from '../data/shops'
import type { AppState, DirectoryShop, ShopFloor } from '../types'

const DEFAULT_SERVICES = [
  'Coupe homme · 50 MAD',
  'Coupe + masques · 50 MAD',
]

const PROFILE_BANK: Record<
  string,
  Partial<DirectoryShop> & { description: string; tags: string[] }
> = {
  [LIVE_SHOP_ID]: {
    description:
      'Salon phare AvantMoi à Hamria. File en direct, points fidélité et menu à prix affichés.',
    tags: ['File en direct', 'Points fidélité', 'Walk-in'],
    services: DEFAULT_SERVICES,
    hours: 'Lun–Sam 09:00–20:00',
    phone: '0611223344',
    city: 'Meknès',
    website: null,
  },
  'salon-medina': {
    description:
      'Ambiance médina, coupe classique et masques au cœur de Meknès.',
    tags: ['Médina', 'Tradition', 'Menu'],
    services: DEFAULT_SERVICES,
    hours: 'Tous les jours 10:00–21:00',
    city: 'Meknès',
  },
  'salon-fauteuil': {
    description:
      'Salon moderne en ville nouvelle — fauteuils libres souvent en journée.',
    tags: ['Moderne', 'Ville nouvelle', 'Menu'],
    services: DEFAULT_SERVICES,
    hours: 'Lun–Ven 09:30–19:30',
    city: 'Meknès',
  },
  'salon-coupe': {
    description: 'Coupe Club près de Marjane — idéal après le shopping.',
    tags: ['Marjane', 'Masques', 'Famille'],
    services: DEFAULT_SERVICES,
    hours: 'Lun–Sam 10:00–20:00',
    city: 'Meknès',
  },
  'salon-room': {
    description: 'Barber Room : espace cosy, coupe et masques peau / visage.',
    tags: ['Cosy', 'Masques', 'Thé'],
    services: DEFAULT_SERVICES,
    hours: 'Mar–Dim 11:00–21:00',
    city: 'Meknès',
  },
  'salon-oliviers': {
    description: 'Les Oliviers à Sidi Saïd — file souvent animée le week-end.',
    tags: ['Sidi Saïd', 'Boisson offerte', 'Walk-in'],
    services: DEFAULT_SERVICES,
    hours: 'Tous les jours 09:00–20:30',
    city: 'Meknès',
  },
}

function hashSeed(input: string): number {
  let h = 0
  for (let i = 0; i < input.length; i += 1) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0
  }
  return h
}

export function coverHue(seed: string): number {
  return hashSeed(seed) % 360
}

export function shopMonogram(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'B'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export function formatHours(raw: string | null): string {
  if (!raw) return 'Horaires non renseignés'
  return raw
    .replace(/Mo/g, 'Lun')
    .replace(/Tu/g, 'Mar')
    .replace(/We/g, 'Mer')
    .replace(/Th/g, 'Jeu')
    .replace(/Fr/g, 'Ven')
    .replace(/Sa/g, 'Sam')
    .replace(/Su/g, 'Dim')
    .replace(/;/g, ' · ')
}

export function enrichShopProfile(
  shop: DirectoryShop,
  floor?: ShopFloor | null,
): DirectoryShop {
  const bank = PROFILE_BANK[shop.id]
  const chairCount =
    floor?.barbers.filter((b) => b.active).length ??
    shop.chairCount ??
    bank?.chairCount ??
    null
  const liveMenu =
    floor?.services
      .filter((s) => s.active)
      .map((s) => `${s.name} · ${s.priceMad} MAD`) ?? []
  const services =
    liveMenu.length > 0
      ? liveMenu
      : shop.services?.length > 0
        ? shop.services
        : bank?.services ?? DEFAULT_SERVICES
  const tags =
    shop.tags?.length > 0
      ? shop.tags
      : bank?.tags ??
        (shop.live ? ['File en direct'] : ['OpenStreetMap'])

  return {
    ...shop,
    city: shop.city || bank?.city || shop.area || 'Maroc',
    phone: shop.phone || bank?.phone || null,
    hours: shop.hours || bank?.hours || null,
    website: shop.website ?? bank?.website ?? null,
    description:
      shop.description ||
      bank?.description ||
      `Barbershop ${shop.name} — ${shop.area || shop.city || 'à proximité'}.`,
    services,
    tags,
    chairCount,
    coverSeed: shop.coverSeed || shop.id || shop.name,
    live: shop.live,
  }
}

export function shopFromFloor(floor: ShopFloor): DirectoryShop {
  const base: DirectoryShop = {
    id: floor.id,
    name: floor.name,
    address: floor.address,
    area: floor.area,
    city: floor.city,
    lat: floor.lat,
    lng: floor.lng,
    phone: null,
    hours: null,
    website: null,
    description: '',
    services: floor.services
      .filter((s) => s.active)
      .map((s) => `${s.name} · ${s.priceMad} MAD`),
    tags: [],
    chairCount: floor.barbers.filter((b) => b.active).length,
    coverSeed: floor.id,
    live: floor.live,
  }
  return enrichShopProfile(base, floor)
}

/** Fusionne OSM + salons locaux (profils riches) sans doublons. */
export function mergeDirectoryWithFloors(
  directory: DirectoryShop[],
  state: AppState,
): DirectoryShop[] {
  const floors = [
    {
      id: state.salon.id || LIVE_SHOP_ID,
      name: state.salon.name,
      city: state.salon.city,
      area: 'Hamria',
      address: 'Quartier Hamria',
      lat: 33.8864,
      lng: -5.5468,
      live: true,
      barbers: state.barbers,
      tickets: state.tickets,
      services: state.services,
    } satisfies ShopFloor,
    ...state.places,
  ]

  const byId = new Map<string, DirectoryShop>()
  for (const shop of directory) {
    const floor = floors.find((f) => f.id === shop.id) ?? null
    byId.set(shop.id, enrichShopProfile(shop, floor))
  }
  for (const floor of floors) {
    if (!byId.has(floor.id)) {
      byId.set(floor.id, shopFromFloor(floor))
    } else {
      byId.set(floor.id, enrichShopProfile(byId.get(floor.id)!, floor))
    }
  }
  return Array.from(byId.values())
}

export function teamNames(state: AppState, shopId: string): string[] {
  if (shopId === LIVE_SHOP_ID || shopId === state.salon.id) {
    return state.barbers.filter((b) => b.active).map((b) => b.name)
  }
  const place = state.places.find((p) => p.id === shopId)
  return place?.barbers.filter((b) => b.active).map((b) => b.name) ?? []
}

export type ShopMenuItem = {
  name: string
  priceMad: number | null
  durationMinutes: number | null
}

/** Menu tarifé affiché sur la fiche salon / profil barber. */
export function shopMenuItems(
  shop: DirectoryShop,
  state: AppState,
): ShopMenuItem[] {
  if (shop.id === LIVE_SHOP_ID || shop.id === state.salon.id) {
    const live = state.services.filter((s) => s.active)
    if (live.length > 0) {
      return live.map((s) => ({
        name: s.name,
        priceMad: s.priceMad,
        durationMinutes: s.durationMinutes,
      }))
    }
  }
  const place = state.places.find((p) => p.id === shop.id)
  if (place) {
    const active = place.services.filter((s) => s.active)
    if (active.length > 0) {
      return active.map((s) => ({
        name: s.name,
        priceMad: s.priceMad,
        durationMinutes: s.durationMinutes,
      }))
    }
  }
  return (shop.services.length > 0 ? shop.services : DEFAULT_SERVICES).map(
    (line) => {
      const priced = line.match(/^(.*?)\s*[·•-]\s*(\d+)\s*MAD$/i)
      if (priced) {
        return {
          name: priced[1].trim(),
          priceMad: Number(priced[2]),
          durationMinutes: null,
        }
      }
      return { name: line, priceMad: 50, durationMinutes: null }
    },
  )
}
