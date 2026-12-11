import { useEffect, useRef, useState } from 'react'

interface DetectedBarcode {
  rawValue: string
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>
}
type BarcodeDetectorCtor = new (options: { formats: string[] }) => BarcodeDetectorLike

function detectorCtor(): BarcodeDetectorCtor | null {
  const ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector
  return ctor ?? null
}

export function canScanQr() {
  return Boolean(detectorCtor()) && Boolean(navigator.mediaDevices?.getUserMedia)
}

/** Lecture du QR par la caméra (navigateurs qui ont BarcodeDetector). */
export function QrScan({ onCode, onCancel }: { onCode: (value: string) => void; onCancel: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const Ctor = detectorCtor()
    if (!Ctor) return
    const detector = new Ctor({ formats: ['qr_code'] })
    let stream: MediaStream | null = null
    let timer = 0
    let done = false

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then(async (media) => {
        stream = media
        const video = videoRef.current
        if (!video || done) return
        video.srcObject = media
        await video.play()
        const tick = async () => {
          if (done || !videoRef.current) return
          try {
            const codes = await detector.detect(videoRef.current)
            if (codes[0]?.rawValue) {
              done = true
              onCode(codes[0].rawValue)
              return
            }
          } catch {
            /* image pas encore prête */
          }
          timer = window.setTimeout(tick, 250)
        }
        void tick()
      })
      .catch(() => setError('Caméra indisponible. Tapez le code à 6 chiffres.'))

    return () => {
      done = true
      window.clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [onCode])

  return (
    <div className="kiosk-scan">
      {error ? <p className="kiosk-error">{error}</p> : <video ref={videoRef} muted playsInline />}
      <p className="kiosk-hint">Présentez le QR code de votre téléphone devant la caméra.</p>
      <button type="button" className="kiosk-btn ghost" onClick={onCancel}>
        Taper le code à la place
      </button>
    </div>
  )
}
