import { useCallback, useEffect, useRef, useState } from 'react'
import assetMain from '../assets/Blue and Pink Watercolor Gender Reveal Invitation.png'
import asset1 from '../assets/Blue and Pink Watercolor Gender Reveal Invitation (1).png'
import asset2 from '../assets/Blue and Pink Watercolor Gender Reveal Invitation (2).png'
import asset7 from '../assets/Blue and Pink Watercolor Gender Reveal Invitation (7).png'

export type GuestPrediction = {
  name: string
  prediction: 'Boy' | 'Girl'
  babyName: string
}

type PhotoboothModalProps = {
  open: boolean
  onClose: () => void
  guest: GuestPrediction | null
}

const FRAME_WIDTH = 1080
const FRAME_HEIGHT = 1920

export function PhotoboothModal({ open, onClose, guest }: PhotoboothModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user')
  const [cameraError, setCameraError] = useState('')
  const [cameraReady, setCameraReady] = useState(false)
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null)
  const [capturedFile, setCapturedFile] = useState<File | null>(null)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    setCameraReady(false)
  }, [])

  const startCamera = useCallback(async (mode: 'user' | 'environment') => {
    stopCamera()
    setCameraError('')

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera is unavailable on this browser. Use "Upload / Camera" below.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: mode,
          width: { ideal: 1080 },
          height: { ideal: 1920 },
        },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        setCameraReady(true)
      }
    } catch {
      setCameraError('Could not access camera. Allow camera permission or use "Upload / Camera" below.')
    }
  }, [stopCamera])

  useEffect(() => {
    if (!open) {
      stopCamera()
      setCapturedUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
      setCapturedFile(null)
      setCountdown(null)
      return
    }

    if (!capturedUrl) {
      void startCamera(facingMode)
    }

    return () => {
      stopCamera()
    }
  }, [open, facingMode, capturedUrl, startCamera, stopCamera])

  const drawFrameOverlay = (ctx: CanvasRenderingContext2D, cornerImgs: HTMLImageElement[]) => {
    // Watercolor corner assets overlapping the photo window
    const cornerSize = 300
    const [tl, tr, bl, br] = cornerImgs
    if (tl?.complete && tl.naturalWidth > 0) ctx.drawImage(tl, -20, 170, cornerSize, cornerSize)
    if (tr?.complete && tr.naturalWidth > 0) ctx.drawImage(tr, FRAME_WIDTH - 280, 170, cornerSize, cornerSize)
    if (bl?.complete && bl.naturalWidth > 0) ctx.drawImage(bl, -20, FRAME_HEIGHT - 560, cornerSize, cornerSize)
    if (br?.complete && br.naturalWidth > 0) ctx.drawImage(br, FRAME_WIDTH - 280, FRAME_HEIGHT - 560, cornerSize, cornerSize)

    // Subtle watercolor confetti dots around top & bottom
    const dots = [
      { x: 140, y: 110, r: 10, c: 'rgba(79, 158, 227, 0.35)' },
      { x: 185, y: 175, r: 6, c: 'rgba(243, 139, 168, 0.4)' },
      { x: FRAME_WIDTH - 150, y: 120, r: 9, c: 'rgba(243, 139, 168, 0.35)' },
      { x: FRAME_WIDTH - 190, y: 185, r: 6, c: 'rgba(79, 158, 227, 0.4)' },
      { x: 150, y: FRAME_HEIGHT - 120, r: 8, c: 'rgba(243, 139, 168, 0.35)' },
      { x: FRAME_WIDTH - 150, y: FRAME_HEIGHT - 120, r: 8, c: 'rgba(79, 158, 227, 0.35)' },
    ]
    dots.forEach((d) => {
      ctx.fillStyle = d.c
      ctx.beginPath()
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
      ctx.fill()
    })

    // Top Header: BOY OR GIRL?
    ctx.textAlign = 'center'
    ctx.font = '900 78px "Bobby Jones", "Baloo 2", "Trebuchet MS", sans-serif'
    ctx.fillStyle = '#4f9ee3'
    ctx.fillText('BOY', FRAME_WIDTH / 2 - 210, 150)
    ctx.fillStyle = '#5a5a5a'
    ctx.fillText('OR', FRAME_WIDTH / 2 - 25, 150)
    ctx.fillStyle = '#f38ba8'
    ctx.fillText('GIRL?', FRAME_WIDTH / 2 + 185, 150)

    ctx.font = '800 30px "Trebuchet MS", sans-serif'
    ctx.fillStyle = '#b88424'
    ctx.fillText('MAXINE & SPENCER', FRAME_WIDTH / 2, 205)

    // Dynamic Team Boy / Team Girl Banner
    const bannerY = FRAME_HEIGHT - 340
    const bannerH = 160
    const bannerGrad = ctx.createLinearGradient(0, bannerY, FRAME_WIDTH, bannerY)
    if (guest?.prediction === 'Girl') {
      bannerGrad.addColorStop(0, 'rgba(243, 139, 168, 0.96)')
      bannerGrad.addColorStop(1, 'rgba(244, 114, 150, 0.96)')
    } else if (guest?.prediction === 'Boy') {
      bannerGrad.addColorStop(0, 'rgba(79, 158, 227, 0.96)')
      bannerGrad.addColorStop(1, 'rgba(56, 139, 212, 0.96)')
    } else {
      bannerGrad.addColorStop(0, 'rgba(79, 158, 227, 0.94)')
      bannerGrad.addColorStop(1, 'rgba(243, 139, 168, 0.94)')
    }

    ctx.fillStyle = bannerGrad
    ctx.fillRect(0, bannerY, FRAME_WIDTH, bannerH)

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(0, bannerY)
    ctx.lineTo(FRAME_WIDTH, bannerY)
    ctx.moveTo(0, bannerY + bannerH)
    ctx.lineTo(FRAME_WIDTH, bannerY + bannerH)
    ctx.stroke()

    ctx.fillStyle = '#ffffff'
    ctx.font = '900 50px "Bobby Jones", "Baloo 2", "Trebuchet MS", sans-serif'
    ctx.fillText(
      guest ? `TEAM ${guest.prediction.toUpperCase()}` : 'TEAM BOY OR TEAM GIRL?',
      FRAME_WIDTH / 2,
      bannerY + 72
    )

    if (guest) {
      ctx.font = '700 32px "Trebuchet MS", sans-serif'
      ctx.fillText(
        `${guest.name}’s guess: "${guest.babyName}"`,
        FRAME_WIDTH / 2,
        bannerY + 124
      )
    }

    // Bottom Date
    ctx.fillStyle = '#b88424'
    ctx.font = '800 30px "Trebuchet MS", sans-serif'
    ctx.fillText('TUESDAY  |  05 DEC', FRAME_WIDTH / 2, FRAME_HEIGHT - 95)
  }

  const composeImage = (source: HTMLVideoElement | HTMLImageElement, mirror: boolean) => {
    setIsProcessing(true)
    const canvas = document.createElement('canvas')
    canvas.width = FRAME_WIDTH
    canvas.height = FRAME_HEIGHT
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      setIsProcessing(false)
      return
    }
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'

    // Blue-to-pink split watercolor background (matching photobooth frame)
    const splitGrad = ctx.createLinearGradient(0, 0, FRAME_WIDTH, 0)
    splitGrad.addColorStop(0, '#8cc9f5')
    splitGrad.addColorStop(0.46, '#b8dcf7')
    splitGrad.addColorStop(0.54, '#f9c8d9')
    splitGrad.addColorStop(1, '#f59eb9')
    ctx.fillStyle = splitGrad
    ctx.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT)

    // Soft watercolor cloud highlights
    const topCloud = ctx.createRadialGradient(FRAME_WIDTH * 0.25, 220, 30, FRAME_WIDTH * 0.25, 220, 420)
    topCloud.addColorStop(0, 'rgba(255, 255, 255, 0.45)')
    topCloud.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = topCloud
    ctx.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT)

    const botCloud = ctx.createRadialGradient(FRAME_WIDTH * 0.75, FRAME_HEIGHT - 220, 30, FRAME_WIDTH * 0.75, FRAME_HEIGHT - 220, 440)
    botCloud.addColorStop(0, 'rgba(255, 255, 255, 0.45)')
    botCloud.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = botCloud
    ctx.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT)

    // Centered Polaroid photo window
    const winX = 80
    const winY = 260
    const winW = FRAME_WIDTH - 160
    const winH = 1240

    const srcW = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth
    const srcH = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight

    const targetRatio = winW / winH
    const srcRatio = srcW / srcH

    let drawW = winW
    let drawH = winH
    let offsetX = winX
    let offsetY = winY

    if (srcRatio > targetRatio) {
      drawH = winH
      drawW = srcH > 0 ? (srcW * winH) / srcH : winW
      offsetX = winX + (winW - drawW) / 2
    } else {
      drawW = winW
      drawH = srcW > 0 ? (srcH * winW) / srcW : winH
      offsetY = winY + (winH - drawH) / 2
    }

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(winX, winY, winW, winH, [320, 320, 36, 36])
    ctx.clip()

    if (mirror) {
      ctx.translate(winX + winW, 0)
      ctx.scale(-1, 1)
      ctx.drawImage(source, winX + winW - (offsetX + drawW), offsetY, drawW, drawH)
    } else {
      ctx.drawImage(source, offsetX, offsetY, drawW, drawH)
    }
    ctx.restore()

    // Outer blush border + inner gold/team hairline trim
    ctx.strokeStyle = '#f1ccd8'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.roundRect(winX, winY, winW, winH, [320, 320, 36, 36])
    ctx.stroke()

    ctx.strokeStyle = guest?.prediction === 'Girl' ? '#f38ba8' : guest?.prediction === 'Boy' ? '#4f9ee3' : '#b88424'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(winX + 12, winY + 12, winW - 24, winH - 24, [308, 308, 28, 28])
    ctx.stroke()

    const loadImg = (src: string) =>
      new Promise<HTMLImageElement>((resolve) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = () => resolve(img)
        img.src = src
      })

    void Promise.all([loadImg(asset1), loadImg(asset2), loadImg(asset7), loadImg(assetMain)]).then(
      (cornerImgs) => {
        drawFrameOverlay(ctx, cornerImgs)

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              setIsProcessing(false)
              return
            }
            const file = new File([blob], 'gender-reveal-myday.png', { type: 'image/png' })
            const url = URL.createObjectURL(blob)
            setCapturedFile(file)
            setCapturedUrl(url)
            stopCamera()
            setIsProcessing(false)
          },
          'image/png',
          0.95
        )
      }
    )
  }

  const handleCapture = () => {
    if (!videoRef.current || !cameraReady || countdown !== null) return
    setCountdown(3)
    window.setTimeout(() => setCountdown(2), 700)
    window.setTimeout(() => setCountdown(1), 1400)
    window.setTimeout(() => {
      setCountdown(null)
      if (videoRef.current) {
        composeImage(videoRef.current, facingMode === 'user')
      }
    }, 2100)
  }

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const img = new Image()
    const objectUrl = URL.createObjectURL(file)
    img.onload = () => {
      composeImage(img, false)
      URL.revokeObjectURL(objectUrl)
    }
    img.src = objectUrl
  }

  const handleRetake = () => {
    if (capturedUrl) URL.revokeObjectURL(capturedUrl)
    setCapturedUrl(null)
    setCapturedFile(null)
  }

  const handleShare = async () => {
    if (!capturedFile) return
    if (navigator.canShare?.({ files: [capturedFile] })) {
      try {
        await navigator.share({
          files: [capturedFile],
          title: 'Boy or Girl? Gender Reveal',
          text: guest
            ? `I voted Team ${guest.prediction} (${guest.babyName})!`
            : 'Joining the Gender Reveal!',
        })
        return
      } catch {
        // User cancelled or share failed; fallback to download
      }
    }
    if (capturedUrl) {
      const a = document.createElement('a')
      a.href = capturedUrl
      a.download = 'gender-reveal-myday.png'
      a.click()
    }
  }

  if (!open) return null

  return (
    <div className="photobooth-backdrop" role="dialog" aria-modal="true" aria-label="Gender Reveal Photobooth">
      <div className="photobooth-modal">
        <header className="photobooth-header">
          <span>MyDay Photobooth (9:16)</span>
          <button type="button" className="photobooth-close" onClick={onClose} aria-label="Close photobooth">
            ✕
          </button>
        </header>

        <div className="photobooth-stage">
          {capturedUrl ? (
            <img src={capturedUrl} alt="Your framed photobooth photo" className="photobooth-result" />
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className={`photobooth-video ${facingMode === 'user' ? 'mirrored' : ''}`}
              />
              <div className="photobooth-overlay" aria-hidden="true">
                <img src={asset1} alt="" className="pb-corner pb-corner-tl" />
                <img src={asset2} alt="" className="pb-corner pb-corner-tr" />
                <img src={asset7} alt="" className="pb-corner pb-corner-bl" />
                <img src={assetMain} alt="" className="pb-corner pb-corner-br" />
                <div className="pb-top">
                  <strong>
                    <span className="arrival-boy">BOY</span>{' '}
                    <span className="arrival-or">OR</span>{' '}
                    <span className="arrival-girl">GIRL?</span>
                  </strong>
                  <span>MAXINE &amp; SPENCER</span>
                </div>
                {guest && (
                  <div className={`pb-badge ${guest.prediction.toLowerCase()}`}>
                    <strong>TEAM {guest.prediction.toUpperCase()}</strong>
                    <span>{guest.name}’s guess: “{guest.babyName}”</span>
                  </div>
                )}
              </div>
              {countdown !== null && <div className="photobooth-countdown">{countdown}</div>}
              {cameraError && <p className="photobooth-error">{cameraError}</p>}
            </>
          )}
        </div>

        <footer className="photobooth-actions">
          {capturedUrl ? (
            <>
              <button type="button" className="pb-btn pb-btn-primary" onClick={handleShare}>
                Share to MyDay / IG / FB
              </button>
              <a className="pb-btn pb-btn-secondary" href={capturedUrl} download="gender-reveal-myday.png">
                Save Photo
              </a>
              <button type="button" className="pb-btn pb-btn-ghost" onClick={handleRetake}>
                Retake
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="pb-btn pb-btn-secondary"
                onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
              >
                Flip
              </button>
              <button
                type="button"
                className="pb-btn pb-btn-primary"
                onClick={handleCapture}
                disabled={!cameraReady || countdown !== null || isProcessing}
              >
                {countdown !== null ? `Snap in ${countdown}...` : 'Take Photo'}
              </button>
              <button
                type="button"
                className="pb-btn pb-btn-ghost"
                onClick={() => fileInputRef.current?.click()}
              >
                Upload / Camera
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="user"
                hidden
                onChange={handleFileUpload}
              />
            </>
          )}
        </footer>
      </div>
    </div>
  )
}
