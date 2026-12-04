import { LIVE_SHOP_ID } from '../data/shops'
import { distanceKm } from '../logic/geo'
import type { DirectoryShop } from '../types'

const ATLAS = { lat: 33.8864, lng: -5.5468 }
const NOMINATIM = 'https://nominatim.openstreetmap.org/search'

let lastNominatimAt = 0

interface NominatimHit {
  place_id: number
  osm_type?: string
  osm_id?: number
  lat: string
  lon: string
  name?: string
  display_name: string
  class?: string
  type?: string
  address?: Record<string, string>
  extratags?: Record<string, string>
}

async function nominatim(params: URLSearchParams): Promise<NominatimHit[]> {
  const wait = 1100 - (Date.now() - lastNominatimAt)
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
  lastNominatimAt = Date.now()
  const response = await fetch(`${NOMINATIM}?${params}`, {
    headers: { 'Accept-Language': 'fr' },
  })
  if (!response.ok) throw new Error('OpenStreetMap indisponible')
  const data = (await response.json()) as NominatimHit[]
  return Array.isArray(data) ? data : []
}

function viewbox(lat: number, lng: number, km: number): string {
  const dLat = km / 111
  const dLng = km / (111 * Math.cos((lat * Math.PI) / 180))
  return `${lng - dLng},${lat + dLat},${lng + dLng},${lat - dLat}`
}

function looksLikeBarbershop(name: string): boolean {
  const cafe = /caf[eé]|مقهى|restaurant|boulangerie/i.test(name)
  const shop = /coiff|barb|حلاق|صالون|salon|barber/i.test(name)
  return !cafe || shop
}

function toShop(hit: NominatimHit): DirectoryShop | null {
  if (hit.class && hit.class !== 'shop') return null
  if (hit.type && hit.type !== 'hairdresser' && hit.type !== 'barber') return null
  const lat = Number(hit.lat)
  const lng = Number(hit.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  const address = hit.address ?? {}
  const street = [address.house_number, address.road || address.pedestrian]
    .filter(Boolean)
    .join(' ')
  const area =
    address.suburb ||
    address.neighbourhood ||
    address.quarter ||
    address.city_district ||
    ''
  const city = address.city || address.town || address.village || ''
  const name = hit.name || 'Barbershop'
  if (!looksLikeBarbershop(name)) return null
  const point = { lat, lng }
  const nearAtlas = distanceKm(point, ATLAS) < 0.2 && /atlas/i.test(name)
  return {
    id: nearAtlas ? LIVE_SHOP_ID : `${hit.osm_type || 'place'}/${hit.osm_id || hit.place_id}`,
    name,
    address: street || area || city || 'Adresse non renseignée',
    area: area || city,
    lat,
    lng,
    phone: hit.extratags?.phone || hit.extratags?.['contact:phone'] || null,
    hours: hit.extratags?.opening_hours || null,
    live: nearAtlas,
  }
}

async function searchRadius(lat: number, lng: number, km: number): Promise<DirectoryShop[]> {
  const params = new URLSearchParams({
    format: 'jsonv2',
    q: 'coiffeur',
    limit: '40',
    bounded: '1',
    viewbox: viewbox(lat, lng, km),
    addressdetails: '1',
    extratags: '1',
  })
  const hits = await nominatim(params)
  const shops: DirectoryShop[] = []
  for (const hit of hits) {
    const shop = toShop(hit)
    if (!shop) continue
    const same = shops.find(
      (item) =>
        item.id === shop.id ||
        (item.name.toLowerCase() === shop.name.toLowerCase() &&
          distanceKm(item, shop) < 0.08),
    )
    if (!same) shops.push(shop)
  }
  return shops
}

export async function fetchNearbyBarbers(
  lat: number,
  lng: number,
): Promise<DirectoryShop[]> {
  const origin = { lat, lng }
  let shops: DirectoryShop[] = []
  for (const km of [5, 12]) {
    shops = await searchRadius(lat, lng, km)
    if (shops.length >= 6) break
  }
  if (distanceKm(origin, ATLAS) <= 15 && !shops.some((shop) => shop.live)) {
    shops.push({
      id: LIVE_SHOP_ID,
      name: 'Barbershop Atlas',
      address: 'Quartier Hamria',
      area: 'Meknès',
      lat: ATLAS.lat,
      lng: ATLAS.lng,
      phone: null,
      hours: null,
      live: true,
    })
  }
  shops.sort((a, b) => distanceKm(origin, a) - distanceKm(origin, b))
  return shops.slice(0, 40)
}

export async function geocodePlace(
  query: string,
): Promise<{ lat: number; lng: number; label: string } | null> {
  const params = new URLSearchParams({
    format: 'jsonv2',
    limit: '1',
    q: query,
  })
  const hits = await nominatim(params)
  const hit = hits[0]
  if (!hit) return null
  const label = hit.display_name.split(',').slice(0, 2).join(',').trim()
  return { lat: Number(hit.lat), lng: Number(hit.lon), label }
}
