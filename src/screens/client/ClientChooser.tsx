import { Link } from 'react-router-dom'
import { PortalFrame } from '../../components/PortalFrame'
import { TopbarBrand } from '../../components/TopbarBrand'
import { StepGlyph } from '../../components/StepTrail'
import { AUDIENCE, audienceBase } from './audience'

/** /client : deux portes, une pour les hommes, une pour les femmes. */
export function ClientChooser() {
  return (
    <PortalFrame role="client">
      <div className="app-screen">
        <header className="app-topbar">
          <span className="topbar-spacer" />
          <TopbarBrand />
          <span className="topbar-spacer" />
        </header>
        <div className="app-content screen-enter">
          <p className="eyebrow">Espace client</p>
          <h1>Vous cherchez…</h1>
          <p className="lead">Choisissez votre espace. Vous pourrez revenir ici à tout moment.</p>
          <div className="audience-doors">
            <Link to={audienceBase('men', false)} className="audience-door men">
              <span className="audience-door-icon">
                <StepGlyph icon="scissors" />
              </span>
              <strong>{AUDIENCE.men.label}</strong>
              <span>Barbershops · coupe, barbe</span>
              <small>/clientm</small>
            </Link>
            <Link to={audienceBase('women', false)} className="audience-door women">
              <span className="audience-door-icon">
                <StepGlyph icon="scissors" />
              </span>
              <strong>{AUDIENCE.women.label}</strong>
              <span>Coiffure femme · coupe, brushing, coloration</span>
              <small>/clientf</small>
            </Link>
          </div>
        </div>
      </div>
    </PortalFrame>
  )
}
