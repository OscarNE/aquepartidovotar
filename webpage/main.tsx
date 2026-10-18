import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { QUIZ_LENGTHS, QuizExperience, TESTS, type QuizLength, type TestId } from './Quiz'
import './styles.css'

function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark" aria-hidden="true">AQP</span>
      <span>¿A qué partido votar?</span>
    </span>
  )
}

const LENGTH_COPY: Record<QuizLength, { title: string; description: string; action: string }> = {
  10: { title: 'Test rápido', description: 'Una selección diversa de 10 preguntas.', action: 'Empezar' },
  30: { title: 'Test medio', description: '30 preguntas: más temas y más matices.', action: 'Abrir' },
  50: { title: 'Test completo', description: 'Las 50 preguntas del test.', action: 'Abrir' },
}

type QuizChoice = { test: TestId; length: QuizLength }

function Landing({ onStart }: { onStart: (choice: QuizChoice) => void }) {
  const [test, setTest] = useState<TestId>('programas')
  const selectedTest = TESTS.find((item) => item.id === test) ?? TESTS[0]

  return (
    <div className="landing-page">
      <header className="site-header">
        <Brand />
        <span className="alpha-badge"><i /> Versión alfa</span>
      </header>

      <main className="landing-main">
        <section className="landing-hero">
          <div className="hero-copy">
            <p className="eyebrow"><span /> Decide con más contexto</p>
            <h1>¿Qué partido está más cerca de tus ideas?</h1>
            <p className="hero-lede">
              Tus ideas, punto de partida. Compara lo que te importa con las propuestas
              de los partidos, a tu ritmo.
            </p>
            <button className="primary-cta" type="button" onClick={() => onStart({ test, length: 10 })}>
              <span>{test === 'programas' ? 'Comparar con los programas' : 'Comparar con las votaciones'}</span>
              <small>10 preguntas · unos 3 minutos</small>
              <b aria-hidden="true">→</b>
            </button>
            <div className="trust-line" aria-label="Características del test">
              <span>Sin registro</span>
              <span>Cálculo local</span>
              <span>Datos en revisión</span>
            </div>
          </div>

          <aside className="test-picker" aria-labelledby="test-picker-title">
            <div className="picker-heading">
              <div>
                <p>Un momento para tus ideas</p>
                <h2 id="test-picker-title">¿Por dónde empezamos?</h2>
              </div>
              <span className="picker-number" aria-hidden="true">↗</span>
            </div>

            <div className="source-switch" role="radiogroup" aria-label="Con qué comparar tus respuestas">
              {TESTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={item.id === test}
                  className={`source-choice source-${item.id}`}
                  onClick={() => setTest(item.id)}
                >
                  <span>{item.title}</span>
                  <small>{item.id === 'programas' ? 'Lo que proponen' : 'Otra mirada · Congreso'}</small>
                </button>
              ))}
            </div>
            <p className="source-description" key={test}>{selectedTest.description}</p>

            {QUIZ_LENGTHS.map((length, index) => (
              <button
                className={index === 0 ? 'test-option featured' : 'test-option'}
                key={length}
                type="button"
                onClick={() => onStart({ test, length })}
              >
                <span className="option-number">{String(index + 1).padStart(2, '0')}</span>
                <span className="option-copy">
                  <strong>{LENGTH_COPY[length].title}</strong>
                  <small>{LENGTH_COPY[length].description}</small>
                </span>
                <span className="option-action">{LENGTH_COPY[length].action} <b aria-hidden="true">↗</b></span>
              </button>
            ))}
          </aside>
        </section>

        <section className="compact-method" aria-label="Cómo funciona">
          <div><b>01</b><span><strong>Responde</strong>Elige la política que prefieres.</span></div>
          <div><b>02</b><span><strong>Comparamos</strong>Aplicamos una puntuación transparente.</span></div>
          <div><b>03</b><span><strong>Interpreta</strong>El resultado orienta; tú decides.</span></div>
        </section>
      </main>

      <footer className="compact-footer">
        <span>Metodología abierta · Privacidad desde el diseño</span>
        <span>Proyecto en desarrollo · 2026</span>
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
