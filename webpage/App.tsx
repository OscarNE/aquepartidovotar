import { useEffect, useState } from 'react'
import { Landing } from './Landing'
import { JUMP_TO_END, JUMP_TO_RESULT, QuizExperience, quizLengths, type QuizChoice, type TestId } from './Quiz'
import { Brand, ElectionNotice, SiteFooter, SiteHeader, TEST_PAGE, ThemeToggle, useTheme } from './SiteChrome'
import { TestPage } from './TestPage'
import './styles.css'
import './landing.css'

export type Page = 'landing' | 'test'

// Pressing a button should feel like pressing a key (landing.css): it stays down at
// least PRESS_MS, even on a quick tap where :active would barely show, and phones that
// can give the lightest buzz. The test starts once the button is back up.
const PRESS_SELECTOR = '.start-test-link, .test-source-start button, .test-modes-start button, .test-modes-switch, .quiz-nav button, .quiz-context-open, .quiz-swap, .quiz-context-done, .quiz-share-links a, .quiz-share-links button, '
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
  const [choice, setChoice] = useState<QuizChoice | null>(() => {
    if (start || !(JUMP_TO_RESULT || JUMP_TO_END)) return start ?? null
    const test: TestId = location.hash === '#votaciones' ? 'votaciones' : 'programas'
    return { test, length: quizLengths(test)[0] }
  })
  useEffect(() => { if (start && !choice) onLeave?.() }, [choice]) // eslint-disable-line react-hooks/exhaustive-deps
  // The test starts when the pressed button has come back up, so the press is felt.
  const startTest = (next: QuizChoice) => setTimeout(() => setChoice(next), PRESS_MS + 60)
  usePressFeel()
  // One theme for the page and the test it starts: the choice made on one holds on the other.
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
  const Current = page === 'test' ? TestPage : Landing
  return <Current onStart={startTest} theme={theme} onToggleTheme={toggleTheme} />
}
