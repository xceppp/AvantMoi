import type { CutFeedback, FeedbackKind } from '../types'

export const FEEDBACK_SCORE: Record<FeedbackKind, number> = {
  good: 5,
  bad: 2,
  reclamation: 1,
}

export const FEEDBACK_LABEL: Record<FeedbackKind, string> = {
  good: 'Bon avis',
  bad: 'Mauvais avis',
  reclamation: 'Réclamation',
}

export function barberRating(feedbacks: CutFeedback[], barberId: string) {
  const mine = feedbacks.filter((f) => f.barberId === barberId)
  if (mine.length === 0) {
    return { average: null as number | null, count: 0, good: 0, bad: 0, reclamations: 0 }
  }
  const total = mine.reduce((sum, f) => sum + FEEDBACK_SCORE[f.kind], 0)
  return {
    average: Math.round((total / mine.length) * 10) / 10,
    count: mine.length,
    good: mine.filter((f) => f.kind === 'good').length,
    bad: mine.filter((f) => f.kind === 'bad').length,
    reclamations: mine.filter((f) => f.kind === 'reclamation').length,
  }
}

export function formatRating(average: number | null) {
  if (average == null) return '—'
  return `${average.toFixed(1)} / 5`
}
