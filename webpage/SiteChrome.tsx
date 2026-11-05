import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { Arrow } from './Arrow'
import { DESIGNER, KOFI, SUPPORT } from './legal'
import { LANGUAGES } from './language'

// The site's frame, on every page: the election notice, the header (the brand, the theme
// switch, the menu) and the footer; the theme and the header's hiding behind them.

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

export type Theme = 'dark' | 'light'

// The system's preference until the person picks one; the pick is remembered.
// The theme is already on the page before React (the scripts in index.html, so the dark
// theme never flashes white): the build render says light, the root's data-theme may
// already say dark (suppressHydrationWarning), and this catches up after.
let hydrated = false

export function useTheme() {
  // Keep the build render and the first browser render identical: light while hydrating
  // the built page. Otherwise (the dev server, or an app mounted later, as a topic page's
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

export function useHeaderHidden() {
  const [hidden, setHidden] = useState(false)
  useEffect(() => followHeaderHidden(setHidden), [])
  return hidden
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

export function ThemeToggle({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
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

// The test page's address, clean as every page's (the dev server falls back to index.html
// for it; the published site serves test/index.html there, infra/lib/clean-urls.ts).
export const TEST_PAGE = '/test/'
