import { useState } from 'react'
import { BackArrow } from '../../components/BackArrow'
import { CutFeedbackForm } from '../../components/CutFeedbackForm'
import { usePlatform } from '../../platform/client/PlatformProvider'
import { errorMessage } from '../../platform/client/transport'
import { useVisits, type Visit } from '../../platform/client/useMyPlace'
import { useApp } from '../../store/AppStore'

const STATUS_LABEL: Record<string, string> = {
  completed: 'Terminé',
  cancelled: 'Annulé',
  absent: 'Absent',
  expired: 'Expiré',
}

function formatDate(ts: number) {
  return new Intl.DateTimeFormat('fr-MA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(ts)
}

export function ClientHistory() {
  const { setClientStep } = useApp()
  const { transport } = usePlatform()
  const [visits] = useVisits()
  const [openFeedbackId, setOpenFeedbackId] = useState<string | null>(null)
  const [sent, setSent] = useState<string[]>([])
  const history = visits ?? []

  async function sendFeedback(visit: Visit, kind: string, comment: string) {
    try {
      await transport.call('ticket.feedback', {
        ticketId: visit.ticketId,
        token: visit.token,
        kind,
        comment,
      })
      setSent((list) => [...list, visit.ticketId])
      return { ok: true as const }
    } catch (err) {
      return { ok: false as const, error: errorMessage(err) }
    }
  }

  return (
    <>
      <BackArrow onClick={() => setClientStep('discover')} label="Retour au menu" />
      <h1>Vos passages</h1>
      <p className="lead">
        Chaque passage terminé sur AvantMoi reste ici, quel que soit le salon.
      </p>

      {history.length === 0 && (
        <div className="panel">
          Aucun passage pour le moment. Après votre premier passage, il
          apparaîtra ici.
        </div>
      )}

      <div className="card-grid auto">
        {history.map((visit) => {
          const canReview = visit.status === 'completed'
          return (
            <article key={visit.ticketId} className="history-card">
              <header className="row-between">
                <strong>{visit.serviceName}</strong>
                <span
                  className={`status-pill ${visit.status === 'completed' ? 'ok' : 'neutral'}`}
                >
                  {STATUS_LABEL[visit.status] ?? visit.status}
                </span>
              </header>
              <div className="sub">
                {visit.salonName}
                {visit.staffName ? ` · avec ${visit.staffName}` : ''}
              </div>
              <div className="sub">
                {formatDate(visit.at)}
                {visit.points > 0 ? ` · +${visit.points} pts` : ''}
              </div>
              {canReview && openFeedbackId !== visit.ticketId && !sent.includes(visit.ticketId) && (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setOpenFeedbackId(visit.ticketId)}
                >
                  Donner un avis / réclamation
                </button>
              )}
              {canReview && (openFeedbackId === visit.ticketId || sent.includes(visit.ticketId)) && (
                <CutFeedbackForm
                  ticketId={visit.ticketId}
                  barberName={visit.staffName}
                  already={sent.includes(visit.ticketId)}
                  submit={(kind, comment) => sendFeedback(visit, kind, comment)}
                  onDone={() => setOpenFeedbackId(null)}
                />
              )}
            </article>
          )
        })}
      </div>
    </>
  )
}
