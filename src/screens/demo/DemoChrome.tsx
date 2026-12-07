import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../store/AppStore'
import type { UserRole } from '../../types'
import { DEMO_HUB, DEMO_MENU, DEMO_ROLE_LABEL, DEMO_ROLE_PATH } from './demoPaths'
import { GUIDE_STEPS, readGuide, writeGuide } from './demoGuide'

const ROLES: UserRole[] = ['client', 'barber', 'admin']

export function DemoChrome({ active }: { active: UserRole }) {
  const navigate = useNavigate()
  const { resetDemo } = useApp()
  const [guideStep, setGuideStep] = useState<number | null>(() => readGuide())
  const guide = guideStep == null ? null : GUIDE_STEPS[guideStep]

  function reset() {
    const ok = window.confirm(
      'Réinitialiser la démo ? La file d’Atlas revient au départ, et le ticket de cette visite est effacé.',
    )
    if (ok) resetDemo()
  }

  function continueGuide() {
    if (guideStep == null) return
    const next = guideStep + 1
    if (next >= GUIDE_STEPS.length) {
      writeGuide(null)
      setGuideStep(null)
      navigate(DEMO_MENU)
      return
    }
    writeGuide(next)
    setGuideStep(next)
    navigate(GUIDE_STEPS[next].path)
  }

  function exploreFreely() {
    writeGuide(null)
    setGuideStep(null)
  }

  return (
    <div className="demo-chrome">
      <div className="demo-bar">
        <div className="demo-bar-row">
          <p className="demo-bar-kicker">Mode démonstration</p>
          <div className="demo-bar-actions">
            <button type="button" onClick={() => navigate(DEMO_HUB)}>
              Retour à la présentation
            </button>
            <button type="button" onClick={reset}>
              Réinitialiser la démo
            </button>
          </div>
        </div>
        <div className="demo-bar-row">
          <div className="demo-switch-wrap">
            <span className="demo-switch-label">Changer d’espace</span>
            <div className="demo-switch" role="group" aria-label="Changer d’espace">
              {ROLES.map((role) => (
                <button
                  key={role}
                  type="button"
                  aria-current={role === active ? 'page' : undefined}
                  onClick={() => navigate(DEMO_ROLE_PATH[role])}
                >
                  {DEMO_ROLE_LABEL[role]}
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className="demo-bar-note">
          File de démonstration. Les trois espaces partagent ces données dans
          ce navigateur. Rien n’est envoyé aux comptes réels, à la file
          publique ni à Google Sheet.
        </p>
      </div>
      {guide ? (
        <div className="demo-guide">
          <p className="demo-guide-step">
            Visite guidée · {guideStep! + 1} / {GUIDE_STEPS.length}
          </p>
          <p className="demo-guide-text">{guide.text}</p>
          <p className="demo-guide-hint">{guide.hint}</p>
          <div className="demo-guide-actions">
            <button type="button" className="deck-btn deck-btn-red" onClick={continueGuide}>
              {guide.next}
            </button>
            <button type="button" className="deck-text" onClick={exploreFreely}>
              Explorer librement
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function DemoQueueNote() {
  const { demoMode } = useApp()
  if (!demoMode) return null
  return (
    <p className="demo-queue-note">
      File de démonstration — visible par le client, le coiffeur et le gérant
      dans ce navigateur seulement.
    </p>
  )
}
