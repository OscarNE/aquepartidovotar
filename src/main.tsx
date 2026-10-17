import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { QuizExperience, type QuizMode } from './Quiz'
import './styles.css'

function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark" aria-hidden="true">AQP</span>
      <span>¿A qué partido votar?</span>
    </span>
  )
}

function Landing({ onStart }: { onStart: (mode: QuizMode) => void }) {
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
              Responde sobre políticas concretas y compara tus prioridades con posiciones
              documentadas de los partidos.
            </p>
            <button className="primary-cta" type="button" onClick={() => onStart('quick')}>
              <span>Empezar test rápido</span>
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
                <p>Elige tu recorrido</p>
                <h2 id="test-picker-title">Tres formas de comparar.</h2>
              </div>
              <span className="picker-number">01—03</span>
            </div>

            <button className="test-option featured" type="button" onClick={() => onStart('quick')}>
              <span className="option-number">01</span>
              <span className="option-copy">
                <strong>Test rápido</strong>
                <small>Una selección diversa de 10 preguntas.</small>
              </span>
              <span className="option-action">Empezar <b aria-hidden="true">↗</b></span>
            </button>

            <button className="test-option" type="button" onClick={() => onStart('advanced')}>
              <span className="option-number">02</span>
              <span className="option-copy">
                <strong>Test avanzado</strong>
                <small>Todas las preguntas y más matices.</small>
              </span>
              <span className="option-action">Abrir <b aria-hidden="true">↗</b></span>
            </button>

            <div className="test-option unavailable" aria-disabled="true">
              <span className="option-number">03</span>
              <span className="option-copy">
                <strong>Voto parlamentario</strong>
                <small>Vota iniciativas reales y compara el resultado.</small>
              </span>
              <span className="coming-soon">Próximamente</span>
            </div>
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
  const [activeMode, setActiveMode] = useState<QuizMode | null>(null)

  if (activeMode) {
    return (
      <div className="quiz-page">
        <header className="quiz-header">
          <button type="button" className="back-button" onClick={() => setActiveMode(null)}>
            <span aria-hidden="true">←</span> Salir del test
          </button>
          <Brand />
          <span className="mode-badge">{activeMode === 'quick' ? 'Test rápido' : 'Test avanzado'}</span>
        </header>
        <main className="quiz-main">
          <QuizExperience mode={activeMode} onExit={() => setActiveMode(null)} />
        </main>
      </div>
    )
  }

  return <Landing onStart={setActiveMode} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
