import { LIVE_SHOP_ID } from './shops'
import type { RewardOffer } from '../types'

/** Points gagnés pour chaque coupe terminée. */
export const POINTS_PER_CUT = 10

/** Catalogue marketing : extras échangeables dès 10 points. */
export const REWARD_CATALOG: RewardOffer[] = [
  {
    id: 'rw-atlas-face',
    shopId: LIVE_SHOP_ID,
    shopName: 'Barbershop Atlas',
    title: 'Soin visage extra',
    description: 'Nettoyage rapide + hydratation après la coupe.',
    pointsCost: 10,
    active: true,
  },
  {
    id: 'rw-atlas-tea',
    shopId: LIVE_SHOP_ID,
    shopName: 'Barbershop Atlas',
    title: 'Thé offert',
    description: 'Un thé à la menthe pendant l’attente.',
    pointsCost: 10,
    active: true,
  },
  {
    id: 'rw-atlas-beard',
    shopId: LIVE_SHOP_ID,
    shopName: 'Barbershop Atlas',
    title: 'Huile de barbe',
    description: 'Application d’huile parfumée en fin de service.',
    pointsCost: 20,
    active: true,
  },
  {
    id: 'rw-medina-face',
    shopId: 'salon-medina',
    shopName: 'Medina Barber',
    title: 'Soin visage express',
    description: 'Extra visage classique — 10 points.',
    pointsCost: 10,
    active: true,
  },
  {
    id: 'rw-fauteuil-wax',
    shopId: 'salon-fauteuil',
    shopName: 'Le Fauteuil',
    title: 'Finition cire',
    description: 'Coiffage à la cire offert avec vos points.',
    pointsCost: 10,
    active: true,
  },
  {
    id: 'rw-coupe-mask',
    shopId: 'salon-coupe',
    shopName: 'Coupe Club',
    title: 'Masque capillaire',
    description: 'Masque hydratant court après la coupe.',
    pointsCost: 15,
    active: true,
  },
  {
    id: 'rw-room-face',
    shopId: 'salon-room',
    shopName: 'Barber Room',
    title: 'Soin visage + serviette chaude',
    description: 'Extra confort dès 10 points.',
    pointsCost: 10,
    active: true,
  },
  {
    id: 'rw-oliviers-tea',
    shopId: 'salon-oliviers',
    shopName: 'Les Oliviers',
    title: 'Boisson offerte',
    description: 'Café ou thé pendant votre passage.',
    pointsCost: 10,
    active: true,
  },
]
