import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Cube } from './Cube'
import { QUIZ_LENGTHS, QuizExperience, TESTS, type QuizLength, type TestId } from './Quiz'
import './styles.css'
import './landing.css'

function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark" aria-hidden="true">AQP</span>
      <span>¿A qué partido votar?</span>
    </span>
  )
}

const LENGTH_COPY: Record<QuizLength, { title: string; minutes: string }> = {
  10: { title: 'Test rápido', minutes: 'unos 3 minutos' },
  30: { title: 'Test medio', minutes: 'unos 9 minutos' },
  50: { title: 'Test completo', minutes: 'unos 15 minutos' },
}

type QuizChoice = { test: TestId; length: QuizLength }
type Theme = 'dark' | 'light'

// The system's preference until the person picks one; the pick is remembered.
function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('theme')
    if (saved === 'dark' || saved === 'light') return saved
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    localStorage.setItem('theme', next)
    setTheme(next)
  }
  return [theme, toggle] as const
}

function Landing({ onStart }: { onStart: (choice: QuizChoice) => void }) {
  const [test, setTest] = useState<TestId>('programas')
  const [theme, toggleTheme] = useTheme()
  const selectedTest = TESTS.find((item) => item.id === test) ?? TESTS[0]

  return (
    <div className="landing" data-theme={theme}>
      <header className="landing-header">
        <b>¿A qué partido votar?</b>
        <button className="theme-toggle" type="button" onClick={toggleTheme}>
          {theme === 'dark' ? 'Fondo blanco' : 'Fondo negro'}
        </button>
      </header>

      <main className="landing-main">
        <section className="landing-copy">
          <h1>¿Qué partido está más cerca de tus ideas?</h1>
          <p className="landing-lede">
            Compara tus respuestas con lo que han votado los partidos en el Congreso
            o con lo que proponen en sus programas.
          </p>

          <div className="source-toggle" role="radiogroup" aria-label="Con qué comparar tus respuestas">
            {TESTS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={item.id === test}
                onClick={() => setTest(item.id)}
              >
                {item.title}
              </button>
            ))}
          </div>
          <p className="source-note">{selectedTest.description}</p>

          <div className="length-list">
            {QUIZ_LENGTHS.map((length) => (
              <button key={length} type="button" onClick={() => onStart({ test, length })}>
                <span>{LENGTH_COPY[length].title}</span>
                <small>{length} preguntas · {LENGTH_COPY[length].minutes}</small>
                <b aria-hidden="true">→</b>
              </button>
            ))}
          </div>
        </section>

        <Cube />
      </main>

      <footer className="landing-footer">
        <span>Versión alfa: los datos siguen en revisión.</span>
        <span>Sin registro. El cálculo se hace en tu navegador.</span>
      </footer>
    </div>
  )
}

function App() {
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
