import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { Cube } from './Cube'
import { StickerCloud, StickerSlots } from './Stickers'
import { QUIZ_LENGTHS, QuizExperience, TESTS, type QuizLength, type TestId } from './Quiz'
import './styles.css'
import './landing.css'

function Brand() {
  return (
    <span className="brand">
      <img className="brand-logo" src="/logo-vota-mejor.svg" width="36" height="36" alt="" />
      <span>Vota Mejor</span>
    </span>
  )
}

const NAV_ITEMS = [
  ['Test político', '/'],
  ['Programas electorales', '/dist/boceto-seo/index.html#programas'],
  ['Votaciones del Congreso', '/dist/boceto-seo/index.html#votaciones'],
  ['Vivienda', '/dist/boceto-seo/index.html#vivienda'],
  ['Inmigración', '/dist/boceto-seo/index.html#inmigracion'],
  ['Metodología', '/dist/boceto-seo/index.html#metodologia'],
] as const

function Navigation() {
  return <details className="site-navigation">
    <summary aria-label="Menú principal"><span className="hamburger" aria-hidden="true"><i /><i /><i /></span></summary>
    <nav aria-label="Navegación principal">
      {NAV_ITEMS.map(([label, href], index) =>
        <a key={label} href={href.replace('/dist/', !import.meta.env.SSR && import.meta.env.DEV ? '/dist/' : '/')}>
          <small>{String(index + 1).padStart(2, '0')}</small> {label}
        </a>,
      )}
    </nav>
  </details>
}

// Real Decreto 806/2026 (BOE, 6 de octubre de 2026). TODO: retire the notice after the election.
const ELECTION_DAY = new Date(Date.UTC(2026, 10, 29))
const inSpanish = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('es', { ...options, timeZone: 'UTC' }).format(ELECTION_DAY)

function ElectionNotice() {
  return (
    <p className="election-notice">
      {/* Material Icons "event" (Apache 2.0), inlined: no request to Google's servers. */}
      <svg className="calendar-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M17 12h-5v5h5v-5zM16 1v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2h-1V1h-2zm3 18H5V8h14v11z" />
      </svg>
      <strong className="notice-label">Próximamente</strong>
      <span>
        Programas electorales{' '}
        <time dateTime={ELECTION_DAY.toISOString().slice(0, 10)}>
          {/* Spanish shorthand for election days: 23J, 29N. */}
          {inSpanish({ day: 'numeric' })}{inSpanish({ month: 'long' })[0].toUpperCase()}
        </time>
      </span>
    </p>
  )
}

type QuizChoice = { test: TestId; length: QuizLength }
type Theme = 'dark' | 'light'

// The system's preference until the person picks one; the pick is remembered.
function useTheme() {
  // Keep the build render and the first browser render identical.
  const [theme, setTheme] = useState<Theme>('light')
  useEffect(() => {
    try {
      const saved = localStorage.getItem('theme')
      setTheme(saved === 'dark' || saved === 'light'
        ? saved
        : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    } catch {
      setTheme(matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    }
  }, [])
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    try { localStorage.setItem('theme', next) } catch { /* Storage may be disabled. */ }
    // A brief cross-fade between themes where the browser supports it; instant otherwise.
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) setTheme(next)
    else document.startViewTransition(() => flushSync(() => setTheme(next)))
  }
  return [theme, toggle] as const
}

// Hides the header while scrolling down and brings it back on any scroll up, so it
// never covers the content but is always one flick away. Not while the menu is open.
function useHeaderHidden() {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let last = scrollY
    const onScroll = () => {
      const y = scrollY
      if (Math.abs(y - last) < 8) return // ignore jitter
      const header = document.querySelector<HTMLElement>('.landing-header')
      const menuOpen = !!header?.querySelector('details[open]')
      // Past its own height it is already stuck to the top, so sliding it away uncovers nothing odd.
      setHidden(y > last && y > (header?.offsetHeight ?? 0) && !menuOpen)
      last = y
    }
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])
  return hidden
}

function Landing({ onStart }: { onStart: (choice: QuizChoice) => void }) {
  const [theme, toggleTheme] = useTheme()
  const headerHidden = useHeaderHidden()

  return (
    <div className="landing" data-theme={theme}>
      <ElectionNotice />
      <header className="landing-header" data-hidden={headerHidden || undefined}>
        <a className="landing-brand" href="/" aria-label="Vota Mejor, inicio"><Brand /></a>
        <div className="header-actions">
          <button className="theme-toggle" type="button" onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Activar tema claro' : 'Activar tema oscuro'}
            title={theme === 'dark' ? 'Activar tema claro' : 'Activar tema oscuro'}>
            <svg className="theme-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {theme === 'dark' ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>
                : <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />}
            </svg>
          </button>
          <Navigation />
        </div>
      </header>

      <main className="landing-main">
        {/* The first screen: on mobile it fills the viewport and leaves the button in the thumb zone. */}
        <div className="landing-hero">
          <div className="landing-intro">
            {/* The h1 is the question people search for; the subtitle belongs to it. */}
            <hgroup className="landing-headline">
              <h1 className="landing-kicker">¿A quién voto?</h1>
              <p className="landing-title">Descubre qué partido está más cerca de tus ideas.</p>
            </hgroup>
          </div>
          <div className="landing-visual">
            <Cube />
            <a className="start-test-link" href="#elige-test">Realizar test político</a>
          </div>
        </div>

        {/* Second screen: what each test compares against. Inverted, so it reads as a new chapter. */}
        <section id="elige-test" className="test-sources inverted" aria-label="Los tests">
          <div className="test-sources-lede">
            <p data-reveal><strong>Informarse no debería ser complicado.</strong></p>
            <p data-reveal>Organizamos los datos de fuentes oficiales para que puedas comparar y sacar tus propias conclusiones.</p>
          </div>
          <StickerCloud />
          <ol className="test-source-list">
            {TESTS.map((item, index) => (
              <li key={item.id} className="test-source">
                {/* The number (CSS counter) and the parties' stickers, on one line. */}
                <div className="test-source-head"><StickerSlots test={index} /></div>
                <h2>{item.heading}</h2>
                {/* Unfolds as the test scrolls in (Stickers.tsx); the inner box is what clips. */}
                <div className="test-source-details">
                  <div>
                    <p>{item.pitch}</p>
                    <div className="test-source-start" role="group" aria-labelledby={`start-${item.id}`}>
                      <span id={`start-${item.id}`}>Hacer test de {item.shortTitle.toLowerCase()}</span>
                      {QUIZ_LENGTHS.map((length) => (
                        <button key={length} type="button" onClick={() => onStart({ test: item.id, length })}>
                          <strong>{length}</strong> preguntas
                        </button>
                      ))}
                    </div>
                    <p className="test-source-period">{item.period}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="landing-footer">
        <span>Versión alfa: los datos siguen en revisión.</span>
        <span>Sin registro. El cálculo se hace en tu navegador.</span>
      </footer>
    </div>
  )
}

export function App() {
  const [choice, setChoice] = useState<QuizChoice | null>(null)

  if (choice) {
    const test = TESTS.find((item) => item.id === choice.test) ?? TESTS[0]

    return (
      <div className="quiz-page">
        <header className="quiz-header">
          <button type="button" className="back-button" onClick={() => setChoice(null)}>
            <span aria-hidden="true">←</span> Salir del test
          </button>
          <Brand />
          <span className="mode-badge">{test.shortTitle} · {choice.length}</span>
        </header>
        <main className="quiz-main">
          <QuizExperience
            key={`${choice.test}-${choice.length}`}
            test={choice.test}
            length={choice.length}
            onExit={() => setChoice(null)}
          />
        </main>
      </div>
    )
  }

  return <Landing onStart={setChoice} />
}

