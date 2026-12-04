/** Normalise un numéro marocain (chiffres uniquement, 0XXXXXXXXX). */
export function normalizePhone(input: string): string {
  let digits = input.replace(/\D/g, '')
  if (digits.startsWith('212')) digits = `0${digits.slice(3)}`
  if (digits.length === 9 && /^[67]/.test(digits)) digits = `0${digits}`
  return digits
}

/** Numéro enregistré : 06… pour le Maroc, +indicatif… pour les autres pays. */
export function canonicalPhone(input: string): string {
  const trimmed = input.trim()
  if (trimmed.startsWith('+')) {
    const digits = trimmed.replace(/\D/g, '')
    if (digits.startsWith('212')) {
      const local = digits.slice(3).replace(/^0+/, '')
      return normalizePhone(local)
    }
    return `+${digits}`
  }
  return normalizePhone(trimmed)
}

export function isValidAccountPhone(phone: string): boolean {
  const canonical = canonicalPhone(phone)
  if (canonical.startsWith('+')) {
    const digits = canonical.slice(1)
    return digits.length >= 8 && digits.length <= 15
  }
  return isValidMoroccoMobile(canonical)
}

export function isValidMoroccoMobile(phone: string): boolean {
  const n = normalizePhone(phone)
  return /^0[67]\d{8}$/.test(n)
}

export function formatPhoneDisplay(phone: string): string {
  if (phone.startsWith('+')) {
    const digits = phone.slice(1).replace(/\D/g, '')
    const grouped = digits.replace(/(\d{3})(?=\d)/g, '$1 ')
    return `+${grouped}`
  }
  const n = normalizePhone(phone)
  if (n.length !== 10) return phone
  return `${n.slice(0, 2)} ${n.slice(2, 4)} ${n.slice(4, 6)} ${n.slice(6, 8)} ${n.slice(8)}`
}
