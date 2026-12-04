export interface Country {
  iso: string
  name: string
  dial: string
}

/** Maroc en tête, puis les pays les plus utiles pour un salon à Meknès. */
export const COUNTRIES: Country[] = [
  { iso: 'MA', name: 'Maroc', dial: '212' },
  { iso: 'FR', name: 'France', dial: '33' },
  { iso: 'ES', name: 'Espagne', dial: '34' },
  { iso: 'BE', name: 'Belgique', dial: '32' },
  { iso: 'NL', name: 'Pays-Bas', dial: '31' },
  { iso: 'DE', name: 'Allemagne', dial: '49' },
  { iso: 'IT', name: 'Italie', dial: '39' },
  { iso: 'PT', name: 'Portugal', dial: '351' },
  { iso: 'GB', name: 'Royaume-Uni', dial: '44' },
  { iso: 'IE', name: 'Irlande', dial: '353' },
  { iso: 'CH', name: 'Suisse', dial: '41' },
  { iso: 'LU', name: 'Luxembourg', dial: '352' },
  { iso: 'US', name: 'États-Unis', dial: '1' },
  { iso: 'CA', name: 'Canada', dial: '1' },
  { iso: 'DZ', name: 'Algérie', dial: '213' },
  { iso: 'TN', name: 'Tunisie', dial: '216' },
  { iso: 'MR', name: 'Mauritanie', dial: '222' },
  { iso: 'SN', name: 'Sénégal', dial: '221' },
  { iso: 'ML', name: 'Mali', dial: '223' },
  { iso: 'CI', name: "Côte d'Ivoire", dial: '225' },
  { iso: 'EG', name: 'Égypte', dial: '20' },
  { iso: 'AE', name: 'Émirats arabes unis', dial: '971' },
  { iso: 'SA', name: 'Arabie saoudite', dial: '966' },
  { iso: 'QA', name: 'Qatar', dial: '974' },
  { iso: 'TR', name: 'Turquie', dial: '90' },
]

export const DEFAULT_COUNTRY = COUNTRIES[0]
