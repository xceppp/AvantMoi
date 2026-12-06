import { useState } from 'react'
import type { FeedbackKind } from '../types'
import { useApp } from '../store/AppStore'

const OPTIONS: { id: FeedbackKind; label: string; hint: string }[] = [
  { id: 'good', label: 'Bon avis', hint: 'Coupe réussie' },
  { id: 'bad', label: 'Mauvais avis', hint: 'Pas satisfait' },
  {
    id: 'reclamation',
    label: 'Réclamation',
    hint: 'Signaler au gérant',
  },
]

export function CutFeedbackForm({
  ticketId,
  barberName,
  onDone,
}: {
  ticketId: string
  barberName?: string | null
  onDone?: () => void
}) {
  const { state, submitFeedback } = useApp()
  const already = state.feedbacks.some((f) => f.ticketId === ticketId)
  const [kind, setKind] = useState<FeedbackKind>('good')
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState(false)

  if (already || ok) {
    return (
      <div className="feedback-card done">
        <strong>Merci pour votre retour</strong>
        <p className="tiny muted">
          Votre avis a été transmis au gérant
          {barberName ? ` et compte pour ${barberName}` : ''}.
        </p>
      </div>
    )
  }

  return (
    <form
      className="feedback-card"
      onSubmit={(e) => {
        e.preventDefault()
        const result = submitFeedback({ ticketId, kind, comment })
        if (!result.ok) {
          setError(result.error)
          return
        }
        setError(null)
        setOk(true)
        onDone?.()
      }}
    >
      <div className="feedback-card-head">
        <strong>Votre avis sur la coupe</strong>
        <span className="tiny muted">
          {barberName
            ? `Avec ${barberName} · visible par le gérant`
            : 'Visible par le gérant'}
        </span>
      </div>

      <div className="feedback-kinds" role="radiogroup" aria-label="Type d’avis">
        {OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={kind === opt.id}
            className={`feedback-kind ${kind === opt.id ? 'active' : ''} ${opt.id}`}
            onClick={() => setKind(opt.id)}
          >
            <strong>{opt.label}</strong>
            <span className="tiny muted">{opt.hint}</span>
          </button>
        ))}
      </div>

      <label className="form-row">
        <span className="tiny muted">
          {kind === 'reclamation'
            ? 'Décrivez le problème'
            : 'Commentaire (optionnel)'}
        </span>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
          placeholder={
            kind === 'good'
              ? 'Ex. Coupe nette, bon accueil…'
              : kind === 'bad'
                ? 'Ex. Attente trop longue, coupe inégale…'
                : 'Expliquez ce qui ne va pas pour le gérant…'
          }
          required={kind === 'reclamation'}
        />
      </label>

      {error && <p className="form-error">{error}</p>}

      <button type="submit" className="btn">
        {kind === 'reclamation' ? 'Envoyer la réclamation' : 'Envoyer l’avis'}
      </button>
    </form>
  )
}
