/** Normalise un numéro marocain (chiffres uniquement, 0XXXXXXXXX). */
export function normalizePhone(input: string): string {
  let digits = input.replace(/\D/g, '')
  if (digits.startsWith('212')) digits = `0${digits.slice(3)}`
  if (digits.length === 9 && digits.startsWith('6')) digits = `0${digits}`
  return digits
}

export function isValidMoroccoMobile(phone: string): boolean {
  const n = normalizePhone(phone)
  return /^0[67]\d{8}$/.test(n)
}

export function formatPhoneDisplay(phone: string): string {
  const n = normalizePhone(phone)
  if (n.length !== 10) return phone
  return `${n.slice(0, 2)} ${n.slice(2, 4)} ${n.slice(4, 6)} ${n.slice(6, 8)} ${n.slice(8)}`
}
