import { Arrow } from './Arrow'
import { InfoPage } from './Pages'

// What the page states about each test, computed from its quiz file at build time
// (prerender.tsx), so the figures follow the data instead of being written by hand.
export type TestStats = {
  questions: number
  parties: string[]
  documented: number
  estimated: number
  topics: number
  firstDate?: string
  lastDate?: string
}

const number = new Intl.NumberFormat('es')
const date = (iso: string) =>
  new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso))
const list = (items: string[]) => new Intl.ListFormat('es', { type: 'conjunction' }).format(items)

function Share({ stats }: { stats: TestStats }) {
  const total = stats.documented + stats.estimated
  return (
    <>
      {number.format(stats.documented)} documentadas y {number.format(stats.estimated)} estimadas,
      de {number.format(total)} ({Math.round((stats.estimated / total) * 100)} % estimadas)
    </>
  )
}

// The methodology, as it is today: a draft to review, not yet indexed (see prerender.mjs).
// It must say only what the pipeline and the code really do (docs/data-architecture.md,
// calculateResults in Quiz.tsx): no claims of verification, authorship or review dates.
export function Methodology({ votaciones, programas }: { votaciones: TestStats; programas: TestStats }) {
  return (
    <InfoPage path="/dist/metodologia/index.html">
      <p className="method-kicker">Metodología · versión alfa</p>
      <h1>Cómo funciona el test</h1>
      <p className="method-lede">
        De dónde salen las preguntas, cómo se decide qué respuesta encaja con cada partido y cómo se calcula tu
        afinidad. También lo que todavía no está bien resuelto.
      </p>

      <section>
        <h2>Dos tests, dos fuentes</h2>
        <h3>Votaciones del Congreso</h3>
        <p>
          Compara tus respuestas con lo que ha votado cada partido en el Pleno del Congreso durante la XV
          legislatura
          {votaciones.firstDate && votaciones.lastDate && (
            <> (votaciones de {date(votaciones.firstDate)} a {date(votaciones.lastDate)})</>
          )}
          . El voto de un partido es el de la mayoría de sus diputados. Podemos cuenta aparte de Sumar, porque
          han votado distinto.
        </p>
        <p>Partidos: {list(votaciones.parties)}.</p>
        <h3>Programas electorales</h3>
        <p>
          Compara tus respuestas con lo que cada partido propuso en su programa para las elecciones generales de
          2023. Lo actualizaremos con los programas del 29N cuando se publiquen. Cada postura se apoya en una cita
          literal del programa, con su página; ERC, Junts y BNG publicaron el suyo en su lengua y la cita se
          mantiene en ella. Los programas de PSOE y Junts proceden de copias publicadas en prensa, porque el
          original no se puede descargar.
        </p>
        <p>Partidos: {list(programas.parties)}. Podemos no aparece: en 2023 no tuvo programa propio.</p>
      </section>

      <section>
        <h2>Las preguntas</h2>
        <p>
          Cada pregunta plantea un problema concreto y varias soluciones; eliges la que más te convence. Las
          preguntas cubren {votaciones.topics} temas, de vivienda e inmigración a pensiones o medio ambiente.
        </p>
        <p>
          Se redactan con modelos de lenguaje a partir de las votaciones o las propuestas de cada tema, y se
          puntúan por claridad, neutralidad, relevancia y por si se distingue bien qué separa cada respuesta de
          las demás. Las que no llegan se reformulan o se descartan.
        </p>
        <p>
          Qué preguntas entran lo decide un algoritmo fijo: va por rondas y en cada una toma la mejor pregunta de
          cada tema, evitando repetir el mismo asunto. Por eso el test de 20 preguntas tiene una de cada tema, y
          el de {votaciones.questions} añade más rondas.
        </p>
      </section>

      <section>
        <h2>Cómo se calcula tu afinidad</h2>
        <p>Para cada partido, cada respuesta tiene un valor:</p>
        <table className="method-table">
          <tbody>
            <tr><th scope="row">+2</th><td>coincide con la posición del partido</td></tr>
            <tr><th scope="row">+1</th><td>coincide en parte o es compatible con ella</td></tr>
            <tr><th scope="row">0</th><td>es neutra, o no consta la posición del partido</td></tr>
            <tr><th scope="row">−1</th><td>se aleja de su posición</td></tr>
            <tr><th scope="row">−2</th><td>es contraria a su posición</td></tr>
          </tbody>
        </table>
        <p>
          Tu afinidad con un partido es la suma de los valores de tus respuestas, llevada a una escala de 0 a 100:
          100 sería coincidir en todas, 0 discrepar en todas y 50 quedar en tierra de nadie. El cálculo se hace en
          tu navegador.
        </p>
        <p>
          No es una probabilidad de voto ni dice que coincidas con todo el programa de un partido: mide cuánto se
          parecen tus respuestas a sus posiciones en estas preguntas.
        </p>
      </section>

      <section>
        <h2>Documentado y estimado</h2>
        <p>
          Cada valor lo asignan dos modelos de lenguaje por separado, sin ver lo que ha decidido el otro. Si
          coinciden, se queda; si difieren poco, se toma el más prudente; si chocan, un tercero decide con las
          pruebas delante, y lo que no ve claro queda marcado para revisión.
        </p>
        <p>
          Un valor es <strong>documentado</strong> cuando se apoya en una votación concreta o en una cita del
          programa, y <strong>estimado</strong> cuando se deduce sin una fuente explícita. Hoy:
        </p>
        <ul>
          <li>Votaciones: <Share stats={votaciones} />.</li>
          <li>Programas: <Share stats={programas} />.</li>
        </ul>
        <p>
          Que un valor sea estimado no quiere decir que esté mal, pero sí que hay que tomarlo con más cautela.
          Al terminar el test, en «Tus respuestas, una a una», puedes ver para cada respuesta la votación o la
          cita en la que se apoya, y en las páginas de cada tema, dónde está cada partido y por qué.
        </p>
      </section>

      <section>
        <h2>Qué ha revisado una persona</h2>
        <p>
          Es una versión alfa. Casi todo lo han producido el proceso automático y los modelos de lenguaje; una
          persona ha revisado los criterios (qué partidos entran, cómo se eligen las preguntas, cómo se cuentan
          los votos), no cada valor uno a uno. Seguimos revisando, empezando por las preguntas del test corto.
        </p>
      </section>

      <section>
        <h2>Tus respuestas</h2>
        <p>
          No hace falta registrarse y tus respuestas no salen de tu dispositivo: no se envían ni se guardan en
          ningún servidor. La web no usa cookies ni analítica; solo recuerda si prefieres el tema claro u oscuro.
        </p>
      </section>

      <a className="start-test-link landing-method-link" href="/">Hacer el test<Arrow /></a>
    </InfoPage>
  )
}
