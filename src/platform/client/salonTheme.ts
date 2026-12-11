import { useEffect } from 'react'
import type { SalonCategory } from '../types'

const WOMEN_BAR_COLOR = '#5c1a45'

/** Plusieurs écrans imbriqués peuvent demander le thème : il reste tant qu’un seul le demande. */
let womenThemeUsers = 0
let previousBarColor: string | null = null

/** Passe toute la page (portail, borne, barre du navigateur) au thème du salon affiché. */
export function useSalonTheme(category: SalonCategory | null | undefined) {
  useEffect(() => {
    if (category !== 'women') return
    const root = document.documentElement
    const meta = document.querySelector('meta[name="theme-color"]')
    if (womenThemeUsers === 0) {
      previousBarColor = meta?.getAttribute('content') ?? null
      root.dataset.salon = 'women'
      meta?.setAttribute('content', WOMEN_BAR_COLOR)
    }
    womenThemeUsers += 1
    return () => {
      womenThemeUsers -= 1
      if (womenThemeUsers > 0) return
      delete root.dataset.salon
      if (meta && previousBarColor) meta.setAttribute('content', previousBarColor)
    }
  }, [category])
}
