import type { UserRole } from '../../types'
import { DEMO_ROLE_PATH } from './demoPaths'

const SLIDE_KEY = 'avantmoi-demo-slide'
const GUIDE_KEY = 'avantmoi-demo-guide'

export const SLIDE_COUNT = 4

export interface GuideStep {
  role: UserRole
  path: string
  text: string
  hint: string
  next: string
}

export const GUIDE_STEPS: GuideStep[] = [
  {
    role: 'client',
    path: DEMO_ROLE_PATH.client,
    text: 'Prenez une place chez Atlas.',
    hint: 'Ouvrez Atlas, choisissez une coupe, puis « Le premier libre ». Le minuteur n’est pas à attendre.',
    next: 'Passer au gérant',
  },
  {
    role: 'admin',
    path: DEMO_ROLE_PATH.admin,
    text: 'Retrouvez le ticket dans la file et ajoutez un client arrivé sur place.',
    hint: 'Le ticket d’Inès est dans File. L’onglet Walk-in ajoute quelqu’un sans rendez-vous.',
    next: 'Passer au coiffeur',
  },
  {
    role: 'barber',
    path: DEMO_ROLE_PATH.barber,
    text: 'Prévenez le client, appelez-le, démarrez puis terminez la coupe.',
    hint: 'Youssef est déjà en service. Prévenez, terminez la coupe en cours, puis appelez, démarrez et terminez.',
    next: 'Revenir au client',
  },
  {
    role: 'client',
    path: DEMO_ROLE_PATH.client,
    text: 'Retrouvez votre coupe dans l’historique et essayez de laisser un avis.',
    hint: 'L’écran de fin propose l’avis. Le profil, onglet Coupes, ouvre l’historique.',
    next: 'Terminer la visite',
  },
]

function readNumber(key: string, max: number): number | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (raw == null || raw === '') return null
    const value = Number(raw)
    if (!Number.isInteger(value) || value < 0 || value > max) return null
    return value
  } catch {
    return null
  }
}

function writeNumber(key: string, value: number | null) {
  try {
    if (value == null) sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, String(value))
  } catch {
    /* private mode can block session storage; the visit still works */
  }
}

export function readSlide(): number {
  return readNumber(SLIDE_KEY, SLIDE_COUNT - 1) ?? 0
}

export function writeSlide(index: number) {
  writeNumber(SLIDE_KEY, index)
}

export function readGuide(): number | null {
  return readNumber(GUIDE_KEY, GUIDE_STEPS.length - 1)
}

export function writeGuide(step: number | null) {
  writeNumber(GUIDE_KEY, step)
}
