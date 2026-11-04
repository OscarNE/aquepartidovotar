import { useEffect, useRef } from 'react'
import { Arrow } from './Arrow'
import { Cube } from './Cube'
import { TESTS, quizLengths, type QuizChoice } from './Quiz'
import { RollingCubes } from './RollingCubes'
import { ElectionNotice, pageHref, SiteFooter, SiteHeader, TEST_PAGE, useHeaderHidden, type Theme } from './SiteChrome'
import { StickerCloud, StickerSlots } from './Stickers'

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

// The two tests, each with its stickers, pitch, lengths and period: on the landing
// (where the stickers sort themselves into the rows) and on the test page.
export function TestList({ onStart }: { onStart: (choice: QuizChoice) => void }) {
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
                {quizLengths(item.id).map((length) => (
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

export function Landing({ onStart, theme, onToggleTheme }: { onStart: (choice: QuizChoice) => void, theme: Theme, onToggleTheme: () => void }) {
  const headerHidden = useHeaderHidden()
  const revealRef = useReveal()

  return (
    <div ref={revealRef} className="landing" data-theme={theme} suppressHydrationWarning>
      <ElectionNotice />
      <SiteHeader current="/" theme={theme} onToggleTheme={onToggleTheme} hidden={headerHidden} />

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
