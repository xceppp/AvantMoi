import { LIVE_SHOP_ID, MEKNES_CENTER } from '../data/shops'
import type { AppState, ShopFloor, Ticket } from '../types'
import { distanceKm } from './geo'
import { estimateWait } from './queue'

export interface ShopCardModel extends ShopFloor {
  km: number
  statusLabel: string
  tone: 'ok' | 'wait' | 'neutral'
}

export function listFloors(state: AppState): ShopFloor[] {
  const atlas: ShopFloor = {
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
  }
  return [atlas, ...state.places]
}

export function resolveFloor(
  state: AppState,
  shopId: string | null,
): ShopFloor | null {
  if (!shopId) return null
  return listFloors(state).find((floor) => floor.id === shopId) ?? null
}

export function findTicket(state: AppState, ticketId: string | null): Ticket | null {
  if (!ticketId) return null
  for (const floor of listFloors(state)) {
    const ticket = floor.tickets.find((item) => item.id === ticketId)
    if (ticket) return ticket
  }
  return null
}

export function findOpenTicket(
  state: AppState,
  accountId: string | null,
): Ticket | null {
  if (!accountId) return null
  for (const floor of listFloors(state)) {
    const ticket = floor.tickets.find(
      (item) =>
        item.clientAccountId === accountId &&
        (item.status === 'waiting' ||
          item.status === 'called' ||
          item.status === 'in_service'),
    )
    if (ticket) return ticket
  }
  return null
}

export function shopTone(floor: ShopFloor): ShopCardModel['tone'] {
  const active = floor.barbers.filter((b) => b.active && b.workStatus !== 'off')
  const free = active.some((b) => b.workStatus === 'available')
  const waiting = floor.tickets.filter(
    (t) => t.status === 'waiting' || t.status === 'called',
  ).length
  if (free && waiting === 0) return 'ok'
  if (waiting > 0) return 'wait'
  return 'neutral'
}

export function shopStatusLabel(floor: ShopFloor): string {
  const tone = shopTone(floor)
  const waiting = floor.tickets.filter(
    (t) => t.status === 'waiting' || t.status === 'called',
  ).length
  if (tone === 'ok') return 'File vide'
  if (waiting === 1) return '1 personne en file'
  if (waiting > 1) return `${waiting} personnes en file`
  return 'Complet pour le moment'
}

export function visibleShops(state: AppState): ShopCardModel[] {
  const origin = state.clientLocation ?? {
    lat: MEKNES_CENTER.lat,
    lng: MEKNES_CENTER.lng,
  }
  let cards = listFloors(state).map((floor) => ({
    ...floor,
    km: distanceKm(origin, floor),
    statusLabel: shopStatusLabel(floor),
    tone: shopTone(floor),
  }))
  cards.sort((a, b) => a.km - b.km)
  if (state.shopBrowse === 'favorites') {
    cards = cards.filter((card) => state.favoriteShopIds.includes(card.id))
  }
  if (state.shopBrowse === 'empty') {
    cards = cards.filter((card) => card.tone === 'ok')
  }
  return cards
}

export function stampFloorTickets(floor: ShopFloor): Ticket[] {
  const now = Date.now()
  const view = {
    barbers: floor.barbers,
    tickets: floor.tickets,
    services: floor.services,
  }
  return floor.tickets.map((ticket) => {
    if (ticket.status !== 'waiting') return ticket
    const estimate = estimateWait(
      view,
      ticket.preference,
      ticket.serviceId,
      ticket.preferredBarberId,
      ticket.id,
    )
    return {
      ...ticket,
      estimateAnchorAt: now,
      estimateMaxMinutes: estimate.canComeNow ? 0 : estimate.maxMinutes,
    }
  })
}

export function commitFloorTickets(
  state: AppState,
  shopId: string,
  tickets: Ticket[],
): AppState {
  if (shopId === state.salon.id) {
    return { ...state, tickets, lastEstimateUpdatedAt: Date.now() }
  }
  return {
    ...state,
    lastEstimateUpdatedAt: Date.now(),
    places: state.places.map((place) =>
      place.id === shopId ? { ...place, tickets } : place,
    ),
  }
}
