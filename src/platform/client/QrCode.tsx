import { toDataURL } from 'qrcode'
import { useEffect, useState } from 'react'

export function QrCode({ value, size = 180 }: { value: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    toDataURL(value, { margin: 1, width: size * 2, errorCorrectionLevel: 'M' })
      .then((url) => {
        if (alive) setSrc(url)
      })
      .catch(() => setSrc(null))
    return () => {
      alive = false
    }
  }, [size, value])

  if (!src) return <div className="qr-box" style={{ width: size, height: size }} />
  return (
    <img
      className="qr-box"
      src={src}
      width={size}
      height={size}
      alt="QR code à scanner sur la borne du salon"
    />
  )
}
