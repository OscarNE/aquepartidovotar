import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Arrow } from './Arrow'
import { TESTS, quizLengths, type QuizChoice, type TestId } from './Quiz'
import { ElectionNotice, SiteFooter, SiteHeader, TEST_PAGE, type Theme } from './SiteChrome'

// The test page, where «Realizar test político» leads: one test (the programs) in two
// lengths. What each length is goes up top, in the room there is; the two buttons, only
// the length in them, side by side down where the thumb reaches. Then the test itself,
// on the same page.
// The lengths are the test's (quizLengths): the shortest one question per topic, the last
// the complete one. The times are a rough estimate: about half a minute a question.
const QUICK = { title: 'Rápido', text: 'Una pregunta por tema para obtener un primer resultado.' }
const FULL = { title: 'Completo', text: 'Más preguntas por tema para afinar el resultado.' }
const modesOf = (test: TestId): { length: number; title: string; time: string; text: string }[] =>
  quizLengths(test).map((length, index, all) => ({
    length, time: `~${Math.round(length / 2)} min`, ...(index === all.length - 1 ? FULL : QUICK),
  }))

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

export function TestPage({ onStart, theme, onToggleTheme }: { onStart: (choice: QuizChoice) => void, theme: Theme, onToggleTheme: () => void }) {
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
      <SiteHeader current={TEST_PAGE} theme={theme} onToggleTheme={onToggleTheme} />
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
          {modesOf(test.id).map((mode) => (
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
          {modesOf(test.id).map((mode) => (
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
