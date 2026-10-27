import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Arrow } from './Arrow'
import { Cube } from './Cube'
import { DESIGNER, KOFI, LEGAL, SUPPORT } from './legal'
import { LANGUAGES } from './language'
import { RollingCubes } from './RollingCubes'
import { StickerCloud, StickerSlots } from './Stickers'
import { JUMP_TO_END, JUMP_TO_RESULT, QUIZ_LENGTHS, QuizExperience, TESTS, type QuizLength, type TestId } from './Quiz'
import './styles.css'
import './landing.css'

export function Brand() {
  return (
    <span className="brand">
      <img className="brand-logo" src="/logo-vota-mejor.svg" width="36" height="36" alt="" />
      <span>Vota Mejor</span>
    </span>
  )
}

const NAV_ITEMS = [
  ['Inicio', '/'],
  ['Test político', '/test/'],
  // Two topic pages (Topics.tsx) by name. Their index is left out for the v0.1, not
  // finished; to bring it back: ['Temas', '/dist/temas/'].
  ['Vivienda', '/dist/temas/vivienda/'],
  ['Inmigración', '/dist/temas/inmigracion/'],
  ['Metodología', '/dist/metodologia/'],
  ['Fuentes', '/dist/fuentes/'],
] as const


// The site's footer, the same on every page. Above: what the project is, every page of
// the site and how to reach us. Below: the legal pages (aviso legal: LSSI; privacidad:
// RGPD) and the small print. No social networks or newsletter, on purpose.
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-main">
        <div className="site-footer-about">
          <a className="site-footer-brand" href="/" aria-label="Vota Mejor, inicio"><Brand /></a>
          <p>
            Proyecto independiente de información política. Gratis y sin registrarse, poniendo los datos al alcance de
            todos.
          </p>
        </div>
        <nav className="site-footer-explore" aria-labelledby="footer-explore">
          <h2 id="footer-explore">Explorar</h2>
          <ul>
            {NAV_ITEMS.map(([label, href]) => (
              <li key={label}><a href={pageHref(href)}>{label}<Arrow /></a></li>
            ))}
          </ul>
        </nav>
        <div className="site-footer-contact">
          <h2>Contacto</h2>
          <ul>
            <li><MailIcon /><a href={`mailto:${SUPPORT.email}`}>{SUPPORT.email}</a></li>
            <li><AlertIcon /><a href={pageHref('/dist/contacto/')}>Avísanos de un error en los datos</a></li>
            <li className="site-footer-coffee"><a className="coffee-key" href={KOFI.url} target="_blank" rel="noopener noreferrer"><CoffeeIcon className="coffee-key-icon" />Invítanos a un café</a></li>
          </ul>
        </div>
      </div>

      <div className="site-footer-bar">
        <p><strong>Vota Mejor</strong> · Proyecto independiente de información política.</p>
        <nav aria-label="Información legal">
          <a href={pageHref('/dist/aviso-legal/')}>Aviso legal</a>
          <a href={pageHref('/dist/privacidad/')}>Privacidad</a>
          <a href={pageHref('/dist/cookies/')}>Cookies</a>
          <a href={pageHref('/dist/contacto/')}>Contacto</a>
        </nav>
      </div>

      <div className="site-footer-fine">
        {/* The designer's mark: the visual design was commissioned; the project is led by its holder (legal.ts). */}
        <img src="/cayi-logo.svg" width="132" height="132" alt="" />
        <div>
          {/* Name and alias apart so tablets can put each on its own line, without the colon (landing.css). */}
          <p>Diseño visual por encargo<span className="site-footer-colon">:</span> <strong>{DESIGNER.name} <span className="site-footer-alias">— {DESIGNER.alias}</span></strong></p>
        </div>
        <div className="site-footer-author">
          <nav aria-label="Diseño visual">
            <a href={DESIGNER.linkedin}>LinkedIn<OutIcon /></a>
            <a href={DESIGNER.github}>GitHub<OutIcon /></a>
            <a href={`mailto:${DESIGNER.email}`}>{DESIGNER.email}</a>
          </nav>
          <p className="site-footer-copy">© {new Date().getFullYear()} Vota Mejor</p>
        </div>
      </div>
    </footer>
  )
}

const MailIcon = () => (
  <svg className="site-footer-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
)
const OutIcon = () => (
  <svg className="site-footer-out" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
)
const AlertIcon = () => (
  <svg className="site-footer-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16v.5" /></svg>
)
// A cup with its steam: the coffee for the project (Ko-fi).
export const CoffeeIcon = ({ className = 'site-footer-icon' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10h13v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z" /><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H16.5" /><path d="M8 3.5c-.8 1 .8 2 0 3M12 3.5c-.8 1 .8 2 0 3" /></svg>
)

// A static page's address, the same on the dev server (vite.config.js renders it there) and
// the published site (built into dist/, served by CloudFront: infra/lib/clean-urls.ts).
// The hrefs say /dist/… for where the build writes them; the address drops it.
export const pageHref = (href: string) => href.replace('/dist/', '/')

// `current` is the href of the page being shown, marked as such in the menu.
export function Navigation({ current }: { current: string }) {
  return <details className="site-navigation">
    <summary aria-label="Menú principal"><span className="hamburger" aria-hidden="true"><i /><i /><i /></span></summary>
    <nav aria-label="Navegación principal">
      {NAV_ITEMS.map(([label, href], index) =>
        <a key={label} href={pageHref(href)} aria-current={href === current ? 'page' : undefined}>
          <small>{String(index + 1).padStart(2, '0')}</small> {label}
        </a>,
      )}
      {/* Under the pages, apart: the site's language (language.ts; main.tsx keeps the
          choice), each named in itself; and last and quiet, a coffee for the project. */}
      <div className="site-language" role="group" aria-label="Idioma">
        {LANGUAGES.map((language) => (
          <button key={language.code} type="button" lang={language.code} data-language={language.code} aria-pressed={language.code === 'es'}>
            {language.name}
          </button>
        ))}
        <p className="site-language-soon" aria-live="polite" />
      </div>
      <a className="site-navigation-coffee coffee-key" href={KOFI.url} target="_blank" rel="noopener noreferrer">
        <CoffeeIcon className="coffee-key-icon" />Invítanos a un café
      </a>
    </nav>
  </details>
}

// Real Decreto 806/2026 (BOE, 6 de octubre de 2026). TODO: retire the notice after the election.
const ELECTION_DAY = new Date(Date.UTC(2026, 10, 29))
const inSpanish = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('es', { ...options, timeZone: 'UTC' }).format(ELECTION_DAY)

export function ElectionNotice() {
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

// `only`: the questions to ask, by id (a topic page's test), instead of the first `length`.
type QuizChoice = { test: TestId; length: QuizLength; only?: string[] }
export type Theme = 'dark' | 'light'

// The system's preference until the person picks one; the pick is remembered.
// The theme is already on the page before React (the scripts in index.html, so the dark
// theme never flashes white): the build render says light, the root's data-theme may
// already say dark (suppressHydrationWarning), and this catches up after.
let hydrated = false

function useTheme() {
  // Keep the build render and the first browser render identical: light while hydrating
  // the built page. Otherwise (the dev server, or a page mounted later, as on leaving the
  // test) the theme already on <html>, kept in step by toggle, or it would paint light.
  const [theme, setTheme] = useState<Theme>(() =>
    typeof document !== 'undefined' && (hydrated || !document.getElementById('root')?.hasChildNodes())
      && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
  useEffect(() => {
    hydrated = true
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
    document.documentElement.dataset.theme = next
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', next === 'dark' ? '#161616' : '#ffffff')
    // A brief cross-fade between themes where the browser supports it; instant otherwise.
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) setTheme(next)
    else document.startViewTransition(() => flushSync(() => setTheme(next)))
  }
  return [theme, toggle] as const
}

// Hides the header while scrolling down and brings it back on any scroll up, so it
// never covers the content but is always one flick away. Not while the menu is open.
// Calls `onChange` with whether it should be hidden; returns how to stop. The same on the
// app's pages (useHeaderHidden) and on the static ones (main.tsx).
export function followHeaderHidden(onChange: (hidden: boolean) => void) {
  let last = scrollY
  const onScroll = () => {
    const y = scrollY
    if (Math.abs(y - last) < 8) return // ignore jitter
    const header = document.querySelector<HTMLElement>('.landing-header')
    const menuOpen = !!header?.querySelector('details[open]')
    // Past its own height it is already stuck to the top, so sliding it away uncovers nothing odd.
    onChange(y > last && y > (header?.offsetHeight ?? 0) && !menuOpen)
    last = y
  }
  addEventListener('scroll', onScroll, { passive: true })
  return () => removeEventListener('scroll', onScroll)
}

function useHeaderHidden() {
  const [hidden, setHidden] = useState(false)
  useEffect(() => followHeaderHidden(setHidden), [])
  return hidden
}

// Elements marked data-reveal fade in as they come on screen (CSS), once. Only armed
// (data-reveals on the root) with JavaScript and motion allowed: otherwise all shows.
function useReveal() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = ref.current
    if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    root.dataset.reveals = ''
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.setAttribute('data-shown', '')
        observer.unobserve(entry.target)
      }
    }, { rootMargin: '0px 0px -15% 0px' })
    root.querySelectorAll('[data-reveal]').forEach((el) => observer.observe(el))
    return () => {
      observer.disconnect()
      delete root.dataset.reveals
      root.querySelectorAll('[data-reveal]').forEach((el) => el.removeAttribute('data-shown'))
    }
  }, [])
  return ref
}

// The switch's icon: the sun with the dark theme on (to go light), the moon otherwise.
export function ThemeIcon({ theme }: { theme: Theme }) {
  return (
    <svg className="theme-icon" data-for={theme} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {theme === 'dark' ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>
        : <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />}
    </svg>
  )
}

export const themeLabel = (theme: Theme) => theme === 'dark' ? 'Activar tema claro' : 'Activar tema oscuro'

function ThemeToggle({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  const label = themeLabel(theme)
  return (
    <button className="theme-toggle" type="button" onClick={onToggle} aria-label={label} title={label}>
      <ThemeIcon theme={theme} />
    </button>
  )
}

// The same switch on the static pages (InfoPage), where the theme is not known when they
// are built: both icons, the one for the theme on shown by landing.css; main.tsx switches.
export function StaticThemeToggle() {
  return (
    <button className="theme-toggle" type="button" data-theme-toggle aria-label="Cambiar el tema claro u oscuro" title="Cambiar el tema claro u oscuro">
      <ThemeIcon theme="dark" />
      <ThemeIcon theme="light" />
    </button>
  )
}

// The site's header, on every page. On the app's pages React keeps its theme and hides it
// (`theme`, `onToggleTheme`, `hidden`); on the static ones (InfoPage), without them, main.tsx
// does the same to the same markup.
export function SiteHeader({ current, theme, onToggleTheme, hidden }: {
  current: string
  theme?: Theme
  onToggleTheme?: () => void
  hidden?: boolean
}) {
  return (
    <header className="landing-header" data-hidden={hidden || undefined}>
      <a className="landing-brand" href="/" aria-label="Vota Mejor, inicio"><Brand /></a>
      <div className="header-actions">
        {theme && onToggleTheme ? <ThemeToggle theme={theme} onToggle={onToggleTheme} /> : <StaticThemeToggle />}
        <Navigation current={current} />
      </div>
    </header>
  )
}

// The two tests, each with its stickers, pitch, lengths and period: on the landing
// (where the stickers sort themselves into the rows) and on the test page.
function TestList({ onStart }: { onStart: (choice: QuizChoice) => void }) {
  return (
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
  )
}

// The test page, where «Realizar test político» leads: one test (the programs) in two
// lengths. What each length is goes up top, in the room there is; the two buttons, only
// the length in them, side by side down where the thumb reaches. Then the test itself,
// on the same page.
const MODES: { length: QuizLength; title: string; time: string; text: string }[] = [
  // The times are a rough estimate: about half a minute a question.
  { length: 20, title: 'Rápido', time: '~10 min', text: 'Una pregunta por tema para obtener un primer resultado.' },
  { length: 50, title: 'Completo', time: '~25 min', text: 'Más preguntas por tema para afinar el resultado.' },
]

// The test page's entrance (landing.css): the title and the keys first appear together in
// the middle, then they part to their places and the modes appear between them. Where that
// middle is depends on the screen, so it is measured here, from the final layout: each
// moves half the room between them, less a little gap. The animations wait for this
// (data-ready), paused on their first frame.
function useMeetIntro() {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const main = ref.current
    const title = main?.querySelector('hgroup')
    const keys = main?.querySelector<HTMLElement>('.test-modes-start')
    if (!main || !title || !keys) return
    const room = keys.offsetTop - (title.offsetTop + title.offsetHeight)
    const meet = `${Math.max(0, room / 2 - 18)}px`
    main.style.setProperty('--meet-top', meet)
    main.style.setProperty('--meet-bottom', meet)
    main.dataset.ready = ''
  }, [])
  return ref
}

// On tablets each key carries its mode's text (keycap-mode, landing.css). The two share one
// size, the text size at most, and grow only while neither text passes two lines: the size
// is measured down from there (to 14px at least) on load and on every resize. Where the
// texts are hidden (phones, desktop, the lowest tablets) nothing is set.
function useModeTextFit() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const tray = ref.current
    if (!tray) return
    const fit = () => {
      tray.style.removeProperty('--mode-fs')
      const texts = [...tray.querySelectorAll<HTMLElement>('.keycap-mode span')].filter((text) => text.offsetParent)
      if (!texts.length) return
      const lines = (text: HTMLElement) => Math.round(text.getBoundingClientRect().height / parseFloat(getComputedStyle(text).lineHeight))
      let size = parseFloat(getComputedStyle(texts[0]).fontSize)
      while (size > 14 && texts.some((text) => lines(text) > 2)) {
        size -= 0.5
        tray.style.setProperty('--mode-fs', `${size}px`)
      }
    }
    fit()
    document.fonts.ready.then(fit)
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])
  return ref
}

// On tablets the test's name heads the keys' panel, as wide as the keys, and so does the
// period under it: their type is scaled
// so each box (as wide as the longest name or period, see TestPage) measures a key's
// width (text widths scale with the type). The CSS asks for it with --fit-current: 1
// (landing.css), so phones and desktops keep theirs. The longest name sets the size, so
// switching tests changes nothing; again when the size changes.
function useCurrentLineFit() {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const group = ref.current
    const line = group?.querySelector<HTMLElement>('.test-modes-current')
    const name = group?.querySelector<HTMLElement>('.test-modes-heading')
    const key = group?.closest('main')?.querySelector<HTMLElement>('.test-modes-start button')
    if (!group || !line || !name || !key) return
    const period = group?.closest('main')?.querySelector<HTMLElement>('.test-modes-source')
    // A box's type scaled so the box measures a key's width, never under the floor.
    const fitTo = (box: HTMLElement, sized: HTMLElement, floor: number) => {
      const size = parseFloat(getComputedStyle(sized).fontSize)
      sized.style.fontSize = `${Math.max(floor, size * key.getBoundingClientRect().width / box.getBoundingClientRect().width)}px`
    }
    const fit = () => {
      line.style.removeProperty('font-size')
      period?.style.removeProperty('font-size')
      if (getComputedStyle(line).getPropertyValue('--fit-current').trim() !== '1') return
      fitTo(name, line, 14)
      if (period) fitTo(period, period, 12) // the period under it, as wide as the keys too
    }
    fit()
    document.fonts.ready.then(fit)
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])
  return ref
}

function TestPage({ onStart }: { onStart: (choice: QuizChoice) => void }) {
  const [theme, toggleTheme] = useTheme()
  // The programs' test by default; the link under the intro swaps to the other one, kept in
  // the hash (#votaciones) so it survives a reload. After mount: the prerender has no hash.
  const [testId, setTestId] = useState<TestId>('programas')
  useEffect(() => {
    if (location.hash === '#votaciones') setTestId('votaciones')
  }, [])
  const test = TESTS.find((item) => item.id === testId)!
  const other = TESTS.find((item) => item.id !== testId)!
  // Each switch replays the panel's entrance on tablets (landing.css): an animation only
  // restarts under a new name, so data-swap alternates between two copies of it.
  const [swaps, setSwaps] = useState(0)
  const switchTest = () => {
    setTestId(other.id)
    setSwaps((count) => count + 1)
    history.replaceState(null, '', other.id === 'programas' ? location.pathname : '#votaciones')
  }
  const intro = useMeetIntro()
  const modeTexts = useModeTextFit()
  const currentLine = useCurrentLineFit()
  return (
    <div className="landing test-page" data-theme={theme} suppressHydrationWarning>
      <ElectionNotice />
      <SiteHeader current={TEST_PAGE} theme={theme} onToggleTheme={toggleTheme} />
      <main ref={intro} className="test-modes" data-swap={swaps ? (swaps % 2 ? 'a' : 'b') : undefined}>
        {/* Copy after JT's proposal: a clearer intro, the modes between rules, a line in
            the middle of the spare room, and the two keys grouped as one selector. */}
        <hgroup ref={currentLine}>
          <h1>Elige tu recorrido</h1>
          <p>Una primera aproximación o un análisis más completo.</p>
          {/* Which test the keys start, and the way to the other one. */}
          <p className="test-modes-current">
            {/* Every test's name in the same box, only the current one shown: the box is as
                wide as the longest, so switching moves nothing. */}
            <span className="test-modes-heading">
              {TESTS.map((item) => (
                <span key={item.id} data-current={item.id === test.id || undefined} aria-hidden={item.id !== test.id || undefined}>{item.heading}</span>
              ))}
            </span>
            <span className="test-modes-dot" aria-hidden="true">·</span>
            <button type="button" className="test-modes-switch" onClick={switchTest}><span>Otros tests</span><Arrow /></button>
          </p>
        </hgroup>
        {/* The test's name again, as the panel's title, for ordenador's two columns
            (landing.css): there the intro's own, above, is hidden and this one shown. */}
        <p className="test-modes-panel-title">
          <span className="test-modes-heading">
            {TESTS.map((item) => (
              <span key={item.id} data-current={item.id === test.id || undefined} aria-hidden={item.id !== test.id || undefined}>{item.heading}</span>
            ))}
          </span>
        </p>
        <dl className="test-modes-info">
          {MODES.map((mode) => (
            <div key={mode.length}>
              <dt>
                <strong>{mode.title}</strong>
                <span className="test-modes-chips"><span>{mode.length} preguntas</span><span>{mode.time}</span></span>
              </dt>
              <dd>{mode.text}</dd>
            </div>
          ))}
        </dl>
        <p className="test-modes-motto">Mismo criterio, distinta profundidad.</p>
        <div ref={modeTexts} className="test-modes-start" role="group" aria-label="Elige cuántas preguntas">
          {MODES.map((mode) => (
            <button key={mode.length} type="button" onClick={() => onStart({ test: test.id, length: mode.length })}>
              {/* The key's top, on its base (landing.css): a computer key. On tablets the
                  mode's card goes into the key (keycap-mode), hidden elsewhere. */}
              <span className="keycap"><strong>{mode.length}</strong> preguntas<span className="keycap-mode"><b>{mode.title} · {mode.time}</b> <span>{mode.text}</span></span></span>
            </button>
          ))}
        </div>
        {/* In the room under the keys (landing.css), not above them. */}
        <p className="test-modes-source">
          {/* Every period in the same box, only the current one shown, like the names. */}
          {TESTS.map((item) => (
            <span key={item.id} data-current={item.id === test.id || undefined} aria-hidden={item.id !== test.id || undefined}>{item.period}</span>
          ))}
        </p>
      </main>
      <SiteFooter />
    </div>
  )
}

function Landing({ onStart }: { onStart: (choice: QuizChoice) => void }) {
  const [theme, toggleTheme] = useTheme()
  const headerHidden = useHeaderHidden()
  const revealRef = useReveal()

  return (
    <div ref={revealRef} className="landing" data-theme={theme} suppressHydrationWarning>
      <ElectionNotice />
      <SiteHeader current="/" theme={theme} onToggleTheme={toggleTheme} hidden={headerHidden} />

      <main className="landing-main">
        {/* The first screen: on mobile it fills the viewport and leaves the button in the thumb zone. */}
        <div className="landing-hero">
          <div className="landing-intro">
            {/* The h1 is the question people search for; the subtitle belongs to it. */}
            <hgroup className="landing-headline">
              {/* These, the subtitle and the button fade in on load, like the rest of the page (CSS); the cube does not. */}
              <h1 className="landing-kicker">¿A quién voto?</h1>
              <p className="landing-title">Descubre qué partido está más cerca de tus ideas.</p>
            </hgroup>
          </div>
          <div className="landing-visual">
            <Cube />
            {/* Wrapped: the fade-in must not take over the button's own animations. */}
            <div className="landing-cta"><a className="start-test-link" href={TEST_PAGE}>Realizar test político</a></div>
          </div>
        </div>

        {/* Second screen: what each test compares against. Inverted, so it reads as a new chapter. */}
        <section id="elige-test" className="test-sources inverted" aria-label="Los tests">
          <div className="test-sources-lede">
            <p data-reveal><strong>Informarse no debería ser complicado.</strong></p>
            <p data-reveal>Organizamos los datos de fuentes oficiales para que puedas comparar y sacar tus propias conclusiones.</p>
          </div>
          <StickerCloud />
          <TestList onStart={onStart} />
        </section>

        {/* A glimpse of the method, pointing to the page that explains it in full. */}
        <section className="landing-method" aria-labelledby="landing-method-title">
          <h2 id="landing-method-title" data-reveal>¿Qué hay detrás de cada resultado?</h2>
          <p data-reveal>
            Te mostramos cómo seleccionamos las preguntas, analizamos los datos y calculamos tus resultados.
          </p>
          {/* Wrapped: the reveal must not take over the button's own transitions. */}
          <div data-reveal>
            <a className="start-test-link landing-method-link" href={pageHref('/dist/metodologia/')}>Metodología<Arrow /></a>
          </div>
        </section>

        <RollingCubes />
      </main>

      <SiteFooter />
    </div>
  )
}

// The test page's address, clean as every page's (the dev server falls back to index.html
// for it; the published site serves test/index.html there, infra/lib/clean-urls.ts).
export const TEST_PAGE = '/test/'
export type Page = 'landing' | 'test'

// Pressing a button should feel like pressing a key (landing.css): it stays down at
// least PRESS_MS, even on a quick tap where :active would barely show, and phones that
// can give the lightest buzz. The test starts once the button is back up.
const PRESS_SELECTOR = '.start-test-link, .test-source-start button, .test-modes-start button, .test-modes-switch, .quiz-nav button, .quiz-context-open, .quiz-context-done, .quiz-share-links a, .quiz-share-links button, '
  + '.quiz-result-more, .quiz-why, .quiz-review-sources a, .topic-sources a'
const PRESS_MS = 110
const EXIT_MS = 300
function usePressFeel() {
  useEffect(() => {
    const down = (event: PointerEvent) => {
      const button = (event.target as Element).closest<HTMLElement>(PRESS_SELECTOR)
      if (!button) return
      const at = performance.now()
      button.setAttribute('data-pressed', '')
      if (event.pointerType === 'touch') navigator.vibrate?.(8)
      const up = () => {
        removeEventListener('pointerup', up)
        removeEventListener('pointercancel', up)
        setTimeout(() => button.removeAttribute('data-pressed'), Math.max(0, PRESS_MS - (performance.now() - at)))
      }
      addEventListener('pointerup', up)
      addEventListener('pointercancel', up)
    }
    addEventListener('pointerdown', down)
    return () => removeEventListener('pointerdown', down)
  }, [])
}

// `start` and `onLeave`: the app opened on a test from a static page (a topic page,
// main.tsx), handed back to it when the test is left.
export function App({ page = 'landing', start, onLeave }: { page?: Page, start?: QuizChoice, onLeave?: () => void }) {
  const [choice, setChoice] = useState<QuizChoice | null>(() => start ?? (JUMP_TO_RESULT || JUMP_TO_END
    ? { test: location.hash === '#votaciones' ? 'votaciones' : 'programas', length: 20 }
    : null))
  useEffect(() => { if (start && !choice) onLeave?.() }, [choice]) // eslint-disable-line react-hooks/exhaustive-deps
  // The test starts when the pressed button has come back up, so the press is felt.
  const startTest = (next: QuizChoice) => setTimeout(() => setChoice(next), PRESS_MS + 60)
  usePressFeel()
  const [theme, toggleTheme] = useTheme()
  // Leaving the test is not a cut: the × turns away and the question fades and sinks,
  // then the page it came from comes in with its own entrance (landing.css).
  const [leaving, setLeaving] = useState(false)
  const exitTest = () => {
    if (leaving) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setChoice(null)
    setLeaving(true)
    setTimeout(() => { setChoice(null); setLeaving(false) }, EXIT_MS)
  }

  if (choice) {
    // The quiz: the notice and the site's header on every screen, the brand where it
    // always is; on the right the theme and, instead of the menu, the way out (the menu
    // would lose the answers), in the menu's place so nothing moves.
    const header = (
      <header className="landing-header">
        <span className="landing-brand"><Brand /></span>
        <div className="header-actions">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <button type="button" className="quiz-exit" onClick={exitTest} aria-label="Salir del test" title="Salir del test">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      </header>
    )
    return (
      <div className="landing quiz-page" data-theme={theme} data-leaving={leaving || undefined} suppressHydrationWarning>
        <QuizExperience
          key={`${choice.test}-${choice.length}`}
          test={choice.test}
          length={choice.length}
          only={choice.only}
          onExit={exitTest}
          notice={<ElectionNotice />}
          header={header}
          resultHeader={<SiteHeader current={TEST_PAGE} theme={theme} onToggleTheme={toggleTheme} />}
          footer={<SiteFooter />}
        />
      </div>
    )
  }

  if (start) return null
  return page === 'test' ? <TestPage onStart={startTest} /> : <Landing onStart={startTest} />
}

