import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { decryptGender } from './revealCrypto'
import { PhotoboothModal, type GuestPrediction } from './components/PhotoboothModal'
import { WatercolorBackground } from './components/WatercolorBackground'
import './App.css'
import assetMain from './assets/Blue and Pink Watercolor Gender Reveal Invitation.png'
import asset1 from './assets/Blue and Pink Watercolor Gender Reveal Invitation (1).png'
import asset2 from './assets/Blue and Pink Watercolor Gender Reveal Invitation (2).png'
import asset3 from './assets/Blue and Pink Watercolor Gender Reveal Invitation (3).png'
import asset4 from './assets/Blue and Pink Watercolor Gender Reveal Invitation (4).png'
import asset5 from './assets/Blue and Pink Watercolor Gender Reveal Invitation (5).png'
import asset6 from './assets/Blue and Pink Watercolor Gender Reveal Invitation (6).png'
import asset7 from './assets/Blue and Pink Watercolor Gender Reveal Invitation (7).png'
import {
  addEntry,
  fetchEntries,
  fetchGuestEntryByDevice,
  isSupabaseConfigured,
  readLocalEntries,
  subscribeToEntries,
  fetchSettings,
  saveSettings,
  type RaceEntry,
} from './raceData'

const EVENT_ID = 'gender-reveal-2026'

function App() {
  const view = new URLSearchParams(window.location.search).get('view')
  const isGuest = view === 'guest'
  const isOrganizer = view === 'organizer'
  const isArrival = view === 'arrival'
  const [entries, setEntries] = useState<RaceEntry[]>(() => readLocalEntries())
  const [raceStarted, setRaceStarted] = useState(false)
  const [raceSecondsLeft, setRaceSecondsLeft] = useState(60)
  const [countdown, setCountdown] = useState<number | 'GO' | null>(null)
  const [revealed, setRevealed] = useState(() => localStorage.getItem('gender-reveal-revealed') === 'true')
  const [revealGender, setRevealGender] = useState<'Boy' | 'Girl'>('Boy')
  const [winnerEntryId, setWinnerEntryId] = useState<string | null>(null)
  const [organizerCode, setOrganizerCode] = useState(
    () => localStorage.getItem('gender-reveal-organizer-code') || '',
  )
  const [organizerUnlocked, setOrganizerUnlocked] = useState(() => sessionStorage.getItem('gender-reveal-organizer') === 'true')
  const [submitted, setSubmitted] = useState(() => localStorage.getItem('gender-reveal-submitted') === 'true')
  const [guestPrediction, setGuestPrediction] = useState<GuestPrediction | null>(() => {
    try {
      const saved = localStorage.getItem('gender-reveal-guest-prediction')
      return saved ? (JSON.parse(saved) as GuestPrediction) : null
    } catch {
      return null
    }
  })
  const [photoboothOpen, setPhotoboothOpen] = useState(false)
  const [error, setError] = useState('')
  const [isFullscreen, setIsFullscreen] = useState(false)

  useEffect(() => {
    if (!isGuest) return
    let active = true
    fetchGuestEntryByDevice(EVENT_ID).then((entry) => {
      if (!active) return
      if (entry) {
        const prediction: GuestPrediction = {
          name: entry.name,
          prediction: entry.prediction,
          babyName: entry.babyName,
        }
        setSubmitted(true)
        setGuestPrediction(prediction)
        localStorage.setItem('gender-reveal-submitted', 'true')
        localStorage.setItem('gender-reveal-guest-prediction', JSON.stringify(prediction))
      } else {
        setSubmitted(false)
        setGuestPrediction(null)
        localStorage.removeItem('gender-reveal-submitted')
        localStorage.removeItem('gender-reveal-guest-prediction')
      }
    })
    return () => {
      active = false
    }
  }, [isGuest])

  useEffect(() => {
    if (!raceStarted) return
    const timer = window.setInterval(() => {
      setRaceSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [raceStarted])

  useEffect(() => {
    let isMounted = true

    const refresh = async () => {
      try {
        const [nextEntries, settings] = await Promise.all([
          fetchEntries(EVENT_ID),
          fetchSettings(EVENT_ID),
        ])
        if (isMounted) {
          setEntries(nextEntries)
          if (settings) {
            setRevealGender(settings.gender)
            setRevealed(settings.revealed)
            if (settings.organizerCode) setOrganizerCode(settings.organizerCode)
            if (settings.revealed) setRaceStarted(true)
          }
        }
      } catch (reason) {
              if (isMounted) setError(reason instanceof Error ? reason.message : 'Could not load race data')

      }
    }

    refresh()

    const channel = subscribeToEntries(EVENT_ID, refresh)
    const pollInterval = isArrival ? window.setInterval(refresh, 3000) : null

    const storageHandler = (event: StorageEvent) => {
      if (event.key === 'gender-reveal-entries') refresh()
      if (event.key === 'gender-reveal-gender' && event.newValue) {
        void decryptGender(event.newValue).then(setRevealGender)
      }
      if (event.key === 'gender-reveal-revealed') {
        setRevealed(event.newValue === 'true')
        if (event.newValue === 'true') setRaceStarted(true)
      }
    }
    window.addEventListener('storage', storageHandler)

    return () => {
      isMounted = false
      window.removeEventListener('storage', storageHandler)
      channel?.unsubscribe()
      if (pollInterval !== null) window.clearInterval(pollInterval)
    }
  }, [isArrival])

  const guestUrl = useMemo(() => {
    const url = new URL(window.location.href)
    url.search = ''
    url.hash = ''
    url.searchParams.set('view', 'guest')
    return url.toString()
  }, [])

  const organizerUrl = useMemo(() => {
    const url = new URL(window.location.href)
    url.search = ''
    url.hash = ''
    url.searchParams.set('view', 'organizer')
    return url.toString()
  }, [])

  const wifiQrValue = 'WIFI:T:WPA;S:GenderReveal;P:12345678;;'
  const arrivalGuestUrl = 'https://gender-reveal-sigma-olive.vercel.app/?view=guest'

  useEffect(() => {
    if (!isArrival) return
    let wakeLock: WakeLockSentinel | null = null
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator) {
          wakeLock = await navigator.wakeLock.request('screen')
        }
      } catch {
        // Ignore if wake lock is unavailable or denied
      }
    }
    requestWakeLock()
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange)
      wakeLock?.release().catch(() => {})
    }
  }, [isArrival])

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // Ignore fullscreen errors
    }
  }

  if (isArrival) {
    return (
      <main className="arrival-page">
        <WatercolorBackground />

        <img src={asset1} alt="" className="arrival-deco arrival-deco-1" aria-hidden="true" />
        <img src={asset2} alt="" className="arrival-deco arrival-deco-2" aria-hidden="true" />
        <img src={asset3} alt="" className="arrival-deco arrival-deco-3" aria-hidden="true" />
        <img src={asset4} alt="" className="arrival-deco arrival-deco-4" aria-hidden="true" />

        <section className="arrival-card">
          <img src={asset5} alt="" className="arrival-card-deco arrival-card-deco-tl" aria-hidden="true" />
          <img src={asset6} alt="" className="arrival-card-deco arrival-card-deco-tr" aria-hidden="true" />
          <img src={asset7} alt="" className="arrival-card-deco arrival-card-deco-bl" aria-hidden="true" />
          <img src={assetMain} alt="" className="arrival-card-deco arrival-card-deco-br" aria-hidden="true" />

          <header className="arrival-header">
            <h1 className="arrival-title">
              <span className="arrival-boy">BOY</span>{' '}
              <span className="arrival-or">OR</span>{' '}
              <span className="arrival-girl">GIRL?</span>
            </h1>
            <p className="arrival-subtitle">
              JOIN US FOR A JOYFUL CELEBRATION
              <br />
              AS WE REVEAL THE SWEETEST SURPRISE!
            </p>
            <p className="arrival-parents">
              <span className="arrival-parents-line" aria-hidden="true" />
              <span className="arrival-girl">MAXINE</span>{' '}
              <span className="arrival-amp">&amp;</span>{' '}
              <span className="arrival-boy">SPENCER</span>
              <span className="arrival-parents-line" aria-hidden="true" />
            </p>
          </header>

          <div className="arrival-qr-grid">
            <div className="arrival-qr-box">
              <h2>1. Connect to Wi-Fi</h2>
              <p>Scan to join automatically</p>
              <div className="qr-box">
                <QRCodeSVG value={wifiQrValue} size={180} level="M" marginSize={2} />
              </div>
              <div className="arrival-wifi-details">
                <span><strong>Wi-Fi:</strong> GenderReveal</span>
              </div>
            </div>

            <div className="arrival-qr-box">
              <h2>2. Join the Reveal</h2>
              <p>Scan to cast your vote</p>
              <div className="qr-box">
                <QRCodeSVG value={arrivalGuestUrl} size={180} level="M" marginSize={2} />
              </div>
              <div className="arrival-wifi-details">
                <span><strong>Guest Page</strong></span>
                <span>Enter your guess &amp; baby name</span>
              </div>
            </div>
          </div>

          <footer className="arrival-footer">
            <p className="arrival-guest-count">
              <strong>{entries.length}</strong>{' '}
              {entries.length === 1 ? 'guest has' : 'guests have'} joined so far!
            </p>
            <p className="arrival-date">TUESDAY | 05 DEC</p>
          </footer>
        </section>

        <button
          type="button"
          className="arrival-fullscreen-btn"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
        >
          {isFullscreen ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
            </svg>
          )}
        </button>
      </main>
    )
  }

  const submitEntry = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)

    try {
      const guestEntry: GuestPrediction = {
        name: String(form.get('name')).trim(),
        prediction: form.get('prediction') as 'Boy' | 'Girl',
        babyName: String(form.get('babyName')).trim(),
      }
      await addEntry(EVENT_ID, guestEntry)
      localStorage.setItem('gender-reveal-submitted', 'true')
      localStorage.setItem('gender-reveal-guest-prediction', JSON.stringify(guestEntry))
      setGuestPrediction(guestEntry)
      setSubmitted(true)
      event.currentTarget.reset()
      setEntries(await fetchEntries(EVENT_ID))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not submit your entry')
    }
  }

  const unlockOrganizer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const enteredCode = String(form.get('code') ?? '').trim()

    if (!organizerCode) {
      if (enteredCode.length < 4) {
        setError('Organizer code must be at least 4 characters')
        return
      }
      localStorage.setItem('gender-reveal-organizer-code', enteredCode)
      setOrganizerCode(enteredCode)
      sessionStorage.setItem('gender-reveal-organizer', 'true')
      setOrganizerUnlocked(true)
      setError('')
      try {
        await saveSettings(EVENT_ID, { gender: revealGender, revealed, organizerCode: enteredCode })
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Could not save organizer code')
      }
      return
    }

    if (enteredCode === organizerCode) {
      sessionStorage.setItem('gender-reveal-organizer', 'true')
      setOrganizerUnlocked(true)
      setError('')
    } else {
      setError('Incorrect organizer code')
    }
  }

  const setGender = async (gender: 'Boy' | 'Girl') => {
    setRevealGender(gender)
    try {
      await saveSettings(EVENT_ID, { gender, revealed, organizerCode: organizerCode || undefined })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save the selected gender')
    }
  }

  const revealResult = async () => {
    setRevealed(true)
    setRaceStarted(true)
    try {
      await saveSettings(EVENT_ID, { gender: revealGender, revealed: true, organizerCode: organizerCode || undefined })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not reveal the result')
    }
  }

  const resetReveal = async () => {
    setRevealed(false)
    setRaceStarted(false)
    try {
      await saveSettings(EVENT_ID, { gender: revealGender, revealed: false, organizerCode: organizerCode || undefined })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not reset the reveal')
    }
  }

  if (isOrganizer) {
    return (
      <main className="organizer-page">
        <img src={asset1} alt="" className="page-deco page-deco-tl" aria-hidden="true" />
        <img src={asset2} alt="" className="page-deco page-deco-br" aria-hidden="true" />
        <section className="organizer-card">
          <p className="guest-kicker">Private event controls</p>
          <h1>Organizer</h1>

          {!organizerUnlocked ? (
            <form onSubmit={unlockOrganizer} className="organizer-lock">
              <label>{organizerCode ? 'Organizer code' : 'Create organizer code'}
                <input
                  name="code"
                  type="password"
                  required
                  minLength={organizerCode ? undefined : 4}
                  placeholder={organizerCode ? 'Enter your code' : 'Choose a private code'}
                />
              </label>
              <button type="submit">{organizerCode ? 'Unlock controls' : 'Set organizer code'}</button>
              {error && <p className="form-error">{error}</p>}
            </form>
          ) : (
            <div className="organizer-controls">
              <div>
                <p className="control-label">Set the final gender</p>
                <div className="gender-setter">
                  <button type="button" className={revealGender === 'Boy' ? 'selected boy' : 'boy'} onClick={() => setGender('Boy')}>Boy</button>
                  <button type="button" className={revealGender === 'Girl' ? 'selected girl' : 'girl'} onClick={() => setGender('Girl')}>Girl</button>
                </div>
              </div>

              <div className="organizer-status">
                <span>Selected result</span>
                <strong className={revealGender.toLowerCase()}>{revealGender}</strong>
              </div>

              <div className="organizer-actions">
                <button type="button" className="reveal-button" disabled={revealed} onClick={revealResult}>{revealed ? 'Result revealed' : 'Reveal now'}</button>
                <button type="button" className="reset-button" onClick={resetReveal}>Reset reveal</button>
                <button
                  type="button"
                  className="reset-button"
                  onClick={() => {
                    sessionStorage.removeItem('gender-reveal-organizer')
                    setOrganizerUnlocked(false)
                    setError('')
                  }}
                >
                  Log out
                </button>
              </div>

              <div className="organizer-links">
                <a href={window.location.pathname}>Open host projection</a>
                <a href={organizerUrl}>This organizer page</a>
              </div>
            </div>
          )}
        </section>
        <PhotoboothModal
          open={photoboothOpen}
          onClose={() => setPhotoboothOpen(false)}
          guest={guestPrediction}
        />
      </main>
    )
  }

  if (isGuest) {
    return (
      <main className="guest-page">
        <img src={asset5} alt="" className="page-deco page-deco-tl" aria-hidden="true" />
        <img src={asset6} alt="" className="page-deco page-deco-tr" aria-hidden="true" />
        <img src={asset7} alt="" className="page-deco page-deco-bl" aria-hidden="true" />
        <img src={assetMain} alt="" className="page-deco page-deco-br" aria-hidden="true" />
        <section className="guest-card">
          <p className="guest-kicker">The greatest race ever</p>
          <h1 className="guest-title"><span className="guest-title-boy">BOY</span> <span className="guest-title-or">OR</span> <span className="guest-title-girl">GIRL?</span></h1>
          <p className="guest-intro">Join the race and make your prediction!</p>
          {submitted ? (
            <div className="success-card">
              <div className="success-check">✓</div>
              <h2>You’re in the race!</h2>
              <p>Your prediction is now locked for this race.</p>
              <button
                type="button"
                className="photobooth-cta-button"
                onClick={() => setPhotoboothOpen(true)}
              >
                📸 Take a Photobooth Selfie (MyDay Ready)
              </button>
            </div>
          ) : (
            <form onSubmit={submitEntry}>
              <label>Your name
                <input name="name" type="text" required maxLength={40} placeholder="Enter your name" />
              </label>
              <fieldset>
                <legend>What do you think?</legend>
                <div className="gender-options">
                  <label className="boy"><input name="prediction" type="radio" value="Boy" required /><span>Boy</span></label>
                  <label className="girl"><input name="prediction" type="radio" value="Girl" /><span>Girl</span></label>
                </div>
              </fieldset>
              <label>Suggested baby name
                <input name="babyName" type="text" required maxLength={40} placeholder="A name for the baby" />
              </label>
              <button className="submit-button" type="submit">Enter the race</button>
              {error && <p className="form-error">{error}</p>}
            </form>
          )}
        </section>
        <PhotoboothModal
          open={photoboothOpen}
          onClose={() => setPhotoboothOpen(false)}
          guest={guestPrediction}
        />
      </main>
    )
  }

  useEffect(() => {
    if (!raceStarted || winnerEntryId || entries.length === 0) return
    const matching = entries.filter((entry) => entry.prediction === revealGender)
    const pool = matching.length > 0 ? matching : entries
    const chosen = pool[Math.floor(Math.random() * pool.length)]
    if (chosen) setWinnerEntryId(chosen.id)
  }, [raceStarted, winnerEntryId, entries, revealGender])

  const raceFinished = raceStarted && raceSecondsLeft === 0
  const showReveal = revealed && raceFinished
  const winnerEntry = entries.find((entry) => entry.id === winnerEntryId) ?? null

  return (
    <main className={`host-page ${showReveal ? `theme-${revealGender.toLowerCase()}` : ''}`}>
      <WatercolorBackground />
      <section className="race-panel">
        <div className="race-watercolor-bg" aria-hidden="true">
          <img className="race-wash race-wash-blue" src={asset6} alt="" />
          <img className="race-wash race-wash-pink" src={asset4} alt="" />
          <img className="race-balloons race-balloons-blue" src={asset2} alt="" />
          <img className="race-balloons race-balloons-pink" src={asset1} alt="" />
        </div>
        <div className="race-heading">
          <p>The greatest race ever</p>
          {showReveal ? (
            <h1 className={`revealed-title ${revealGender.toLowerCase()}`}>It’s a <span>{revealGender}!</span></h1>
          ) : (
            <h1 className="race-title">
              <img className="race-heading-bow" src={asset3} alt="" aria-hidden="true" />
              <span className="race-title-boy">BOY</span> <span className="race-title-or">OR</span> <span className="race-title-girl">GIRL?</span>
              <img className="race-heading-bow" src={asset5} alt="" aria-hidden="true" />
            </h1>
          )}
        </div>

        <div className={`track ${raceStarted ? 'race-running' : ''}`}>
          {!showReveal && (
            <img className="track-watermark" src={assetMain} alt="" aria-hidden="true" />
          )}
          {raceStarted && (
            <div className="race-timer" aria-live="polite">
              ⏱️ 0:{String(raceSecondsLeft).padStart(2, '0')}
            </div>
          )}
          {countdown !== null && <div className="countdown" key={countdown}>{countdown}</div>}
          <div className="egg-cell"><div className="egg-core" /></div>
          <div className="sperm-race">
            {entries.slice(0, 16).map((entry, index) => (
              <div
                key={entry.id}
                className={`sperm sperm-style-${index % 5}${raceFinished && entry.id === winnerEntryId ? ' sperm-winner' : ''}`}
                style={{
                  '--lane': `${7 + (index % 8) * 11}%`,
                  '--finish': `${76 + (index % 5) * 3}%`,
                  '--delay': `${index * 180}ms`,
                  '--swimmer': entry.prediction === 'Girl' ? '#f49ab5' : '#78bee5',
                } as CSSProperties}
                title={`${entry.name} · ${entry.prediction} · ${entry.babyName}`}
              >
                <span className="sperm-label">{entry.babyName}</span>
              </div>
            ))}
          </div>
          {showReveal && winnerEntry && (
            <div className={`winner-splash ${revealGender.toLowerCase()}`} role="status" aria-live="polite">
              <div className="winner-splash-burst" aria-hidden="true" />
              <p className="winner-splash-kicker">🎉 Race Winner</p>
              <h2>{winnerEntry.name}</h2>
              <p className="winner-splash-name">
                Suggested baby name: <strong>{winnerEntry.babyName}</strong>
              </p>
            </div>
          )}
        </div>

        <div className="race-actions">
          <button className="start-button" type="button" onClick={() => {
            setRaceStarted(false)
            setWinnerEntryId(null)
            setRaceSecondsLeft(60)
            setCountdown(3)
            window.setTimeout(() => setCountdown(2), 700)
            window.setTimeout(() => setCountdown(1), 1400)
            window.setTimeout(() => setCountdown('GO'), 2100)
            window.setTimeout(() => { setCountdown(null); setRaceStarted(true) }, 2700)
          }}>Start the race</button>
          <button type="button" onClick={() => { setRaceStarted(false); setWinnerEntryId(null); setRaceSecondsLeft(60); setCountdown(null) }}>Reset</button>
        </div>
      </section>

      <aside className="side-panel">
        <section className="qr-card">
          <img className="qr-card-bubbles" src={asset7} alt="" aria-hidden="true" />
          <h2>Join the race</h2>
          <p>Scan to enter your guess</p>
          <div className="qr-box">
            <QRCodeSVG value={guestUrl} size={170} level="M" marginSize={1} />
          </div>
          {!isSupabaseConfigured && <small>Demo mode · local device only</small>}
          <a className="organizer-link" href={`${window.location.pathname}?view=arrival`}>Guest arrival poster</a>
          <a className="organizer-link" href={`${window.location.pathname}?view=organizer`}>Organizer controls</a>
        </section>

        <section className="entries-card">
          <h2>Guest entries</h2>
          <p className="entry-count"><strong>{entries.length}</strong> racers joined</p>
          {error && <p className="form-error">{error}</p>}
          <div className="entry-list">
            {entries.slice().reverse().map((entry) => (
              <div className="entry" key={entry.id}>
                <div className={`entry-avatar ${entry.prediction.toLowerCase()}`}>{entry.name.charAt(0).toUpperCase()}</div>
                <div><strong>{entry.name}</strong><span>{entry.prediction} · {entry.babyName}</span></div>
              </div>
            ))}
          </div>
        </section>
      </aside>
    </main>
  )
}

export default App
