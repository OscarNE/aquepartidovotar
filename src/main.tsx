import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QuizExperience } from './Quiz'
import './styles.css'

const Arrow = () => <span aria-hidden="true">↗</span>

function App() {
  return (
    <>
      <header className="site-header">
        <a className="brand" href="#inicio" aria-label="A qué partido votar, inicio">
          <span className="brand-mark" aria-hidden="true">AQP</span>
          <span>¿A qué partido votar?</span>
        </a>
        <nav aria-label="Navegación principal">
          <a href="#metodo">El método</a>
          <a href="#resultado">El resultado</a>
          <a href="#privacidad">Privacidad</a>
          <a className="nav-cta" href="#ejemplo">Ver ejemplo</a>
        </nav>
      </header>

      <main>
        <section className="hero" id="inicio">
          <div className="hero-copy">
            <p className="eyebrow"><span /> Una herramienta política diferente</p>
            <h1>Una decisión política no cabe en un <em>sí</em> o un <em>no</em>.</h1>
            <p className="hero-lede">
              Compara tus prioridades con las propuestas y decisiones de los partidos,
              teniendo en cuenta los matices, las condiciones y aquello que de verdad te importa.
            </p>
            <div className="hero-actions">
              <a className="button button-primary" href="#ejemplo">Probar una pregunta <Arrow /></a>
              <a className="button button-secondary" href="#metodo">Cómo funciona</a>
            </div>
            <p className="hero-note">Sin registro · Cálculo en tu navegador · Fuentes consultables</p>
          </div>

          <div className="method-preview" aria-label="Resumen visual del proceso">
            <div className="preview-topline">
              <span>Tu afinidad política</span>
              <span className="status-dot">metodología abierta</span>
            </div>
            <div className="preview-flow">
              <div><small>01</small><strong>Tus prioridades</strong><span>Lo que eliges y cuánto te importa</span></div>
              <i aria-hidden="true">→</i>
              <div><small>02</small><strong>La evidencia</strong><span>Programas, propuestas y votaciones</span></div>
              <i aria-hidden="true">→</i>
              <div><small>03</small><strong>La comparación</strong><span>Coincidencias, diferencias y contexto</span></div>
            </div>
            <div className="preview-chart" aria-hidden="true">
              <span style={{ height: '44%' }} />
              <span style={{ height: '68%' }} />
              <span className="active" style={{ height: '88%' }} />
              <span style={{ height: '61%' }} />
              <span style={{ height: '35%' }} />
            </div>
            <p>No te diremos qué pensar. Te mostraremos dónde coincides y por qué.</p>
          </div>
        </section>

        <section className="principles" aria-label="Principios del proyecto">
          <div><strong>Con contexto</strong><span>Las condiciones cambian una respuesta.</span></div>
          <div><strong>Con evidencia</strong><span>Cada posición debe poder comprobarse.</span></div>
          <div><strong>Con privacidad</strong><span>Tu resultado no depende de enviar tus datos.</span></div>
        </section>

        <section className="demo-section" id="ejemplo">
          <div className="section-intro">
            <p className="eyebrow"><span /> Una pregunta, varios matices</p>
            <h2>Las condiciones importan.</h2>
            <p>
              En lugar de convertir una opinión compleja en una escala del 1 al 5,
              preguntamos por la decisión concreta y seguimos el hilo de tu respuesta.
            </p>
          </div>

          <QuizExperience />
        </section>

        <section className="method-section" id="metodo">
          <div className="method-heading">
            <p className="eyebrow"><span /> El método</p>
            <h2>De una opinión a una comparación explicable.</h2>
          </div>
          <div className="method-steps">
            <article>
              <span>01</span>
              <div>
                <h3>Preguntas con contexto</h3>
                <p>Combinamos decisiones directas, preguntas condicionales y elecciones entre alternativas reales.</p>
              </div>
            </article>
            <article>
              <span>02</span>
              <div>
                <h3>Posiciones con respaldo</h3>
                <p>La clasificación de cada partido debe enlazar con programas, iniciativas o votaciones verificables.</p>
              </div>
            </article>
            <article>
              <span>03</span>
              <div>
                <h3>Resultados que se pueden abrir</h3>
                <p>Verás acuerdos, desacuerdos, cobertura de la evidencia y los temas que más influyeron en el resultado.</p>
              </div>
            </article>
          </div>
          <aside className="method-note">
            <span>La idea central</span>
            <blockquote>“La evidencia orienta la posición del partido. El algoritmo compara. Tú decides.”</blockquote>
          </aside>
        </section>

        <section className="result-section" id="resultado">
          <div className="result-intro">
            <p className="eyebrow"><span /> Un resultado que se explica</p>
            <h2>Más útil que un logo y un porcentaje.</h2>
            <p>
              La afinidad política no es una respuesta automática. El resultado muestra
              qué os acerca, qué os separa y la solidez de la evidencia disponible.
            </p>
          </div>

          <div className="result-demo">
            <div className="result-label">
              <span>Ejemplo de estructura</span>
              <span>Datos simulados</span>
            </div>
            <div className="result-summary">
              <div className="party-placeholder" aria-hidden="true">A</div>
              <div>
                <small>Coincidencia más cercana</small>
                <h3>Partido A</h3>
                <p>Una lectura orientativa, no una recomendación de voto.</p>
              </div>
              <div className="score-ring" aria-label="Afinidad ilustrativa alta">
                <strong>Alta</strong>
                <span>afinidad</span>
              </div>
            </div>

            <div className="evidence-split">
              <div>
                <span>Programa electoral</span>
                <strong>Coincidencia alta</strong>
                <i><b style={{ width: '82%' }} /></i>
              </div>
              <div>
                <span>Actividad parlamentaria</span>
                <strong>Coincidencia media</strong>
                <i><b style={{ width: '61%' }} /></i>
              </div>
              <div>
                <span>Cobertura de la evidencia</span>
                <strong>Amplia</strong>
                <i><b style={{ width: '91%' }} /></i>
              </div>
            </div>

            <div className="result-details">
              <div>
                <span className="detail-mark agree">+</span>
                <p><small>Principales acuerdos</small>Vivienda asequible · Transición energética · Educación pública</p>
              </div>
              <div>
                <span className="detail-mark disagree">−</span>
                <p><small>Diferencias importantes</small>Modelo territorial · Fiscalidad del trabajo</p>
              </div>
            </div>
            <p className="simulation-note">Este panel solo ilustra cómo se presentará un resultado. No representa a ningún partido real.</p>
          </div>
        </section>

        <section className="privacy-section" id="privacidad">
          <div className="privacy-copy">
            <p className="eyebrow light"><span /> Privacidad desde el diseño</p>
            <h2>Tu opinión política es tuya.</h2>
            <p>
              El cuestionario y el cálculo están pensados para funcionar en tu navegador.
              Verás el resultado antes de decidir si quieres compartir tus respuestas de forma voluntaria.
            </p>
          </div>
          <div className="privacy-list">
            <div><span>01</span><p><strong>Sin cuenta</strong>No necesitas identificarte para participar.</p></div>
            <div><span>02</span><p><strong>Sin perfiles ocultos</strong>Las respuestas no se usan para publicidad.</p></div>
            <div><span>03</span><p><strong>Consentimiento claro</strong>Compartir datos será siempre opcional y posterior al resultado.</p></div>
          </div>
        </section>

        <section className="closing">
          <p className="eyebrow"><span /> En desarrollo</p>
          <h2>Menos etiquetas.<br />Mejores preguntas.</h2>
          <p>
            Estamos construyendo una herramienta independiente, transparente y útil para decidir el voto con más criterio.
          </p>
          <a className="button button-primary" href="#ejemplo">Ver el ejemplo <Arrow /></a>
        </section>
      </main>

      <footer>
        <a className="brand footer-brand" href="#inicio"><span className="brand-mark">AQP</span><span>¿A qué partido votar?</span></a>
        <p>Una herramienta de orientación, no una recomendación de voto.</p>
        <span>Proyecto en desarrollo · 2026</span>
      </footer>
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
