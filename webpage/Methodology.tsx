import { Fragment } from 'react'
import { Arrow } from './Arrow'
import { MergeCube } from './MergeCube'
import { InfoPage } from './Pages'
import { RollingCubes } from './RollingCubes'
import { EFFECT_WORDS } from './score'

// What the page states about each test, computed from its quiz file at build time
// (prerender.tsx), so the figures follow the data instead of being written by hand.
export type TestStats = {
  questions: number
  parties: { shortName: string, name: string, color: string }[]
  documented: number
  estimated: number
  topics: number
  firstDate?: string
  lastDate?: string
}

const number = new Intl.NumberFormat('es')
const date = (iso: string) =>
  new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso))
// A test's parties as the site shows them: each its colour and its initials.
function Parties({ stats }: { stats: TestStats }) {
  return (
    <ul className="method-parties" aria-label="Partidos">
      {/* A space between them: the row is justified like text (landing.css). */}
      {stats.parties.map((party) => (
        <Fragment key={party.shortName}>
          <li title={party.name}><i style={{ background: party.color }} aria-hidden="true" />{party.shortName}</li>{' '}
        </Fragment>
      ))}
    </ul>
  )
}

// Documented against estimated, as a bar: the documented part in ink, the estimated one
// hatched, the figures under it.
function Share({ name, stats }: { name: string, stats: TestStats }) {
  const total = stats.documented + stats.estimated
  const documented = Math.round((stats.documented / total) * 100)
  return (
    <div className="method-share">
      <p><strong>{name}</strong> <span>{number.format(total)} valores</span></p>
      <div className="method-share-bar" aria-hidden="true"><i style={{ width: `${documented}%` }} /></div>
      <p className="method-share-figures">
        <span><b>{number.format(stats.documented)}</b> documentados ({documented} %)</span>
        <span><b>{number.format(stats.estimated)}</b> estimados ({100 - documented} %)</span>
      </p>
    </div>
  )
}

// The value of an answer for a party, as a row: the figure and a bar of its weight.
// The words are the result's (EFFECT_WORDS): the same ones under «Tus respuestas».
const SCALE: [string, number, string][] = [
  [EFFECT_WORDS[2], 2, 'coincide con la posición del partido'],
  [EFFECT_WORDS[1], 1, 'coincide en parte o es compatible con ella'],
  [EFFECT_WORDS[0], 0, 'es neutra, o no consta la posición del partido'],
  [EFFECT_WORDS[-1], -1, 'se aleja de su posición'],
  [EFFECT_WORDS[-2], -2, 'es contraria a su posición'],
]

// The methodology, as it is today: a draft to review, not yet indexed (see prerender.mjs).
// It must say only what the pipeline and the code really do (docs/data-architecture.md,
// calculateResults in Quiz.tsx): no claims of verification, authorship or review dates.
export function Methodology({ votaciones, programas }: { votaciones: TestStats; programas: TestStats }) {
  return (
    <InfoPage path="/dist/metodologia/">
      {/* The first screen (ordenador: the figure over the copy, filling the screen; elsewhere
          the box steps aside, landing.css). */}
      <div className="method-hero">
        <MergeCube />
        <p className="method-kicker">Metodología</p>
        {/* On one line, as wide as the column (data-fit, fitted in main.tsx). */}
        <h1 data-fit><span>¿Cómo funciona el test?</span></h1>
        <p className="method-lede">
          De dónde salen las preguntas, cómo se decide qué respuesta encaja con cada partido y cómo se calcula tu
          afinidad. También lo que todavía no está bien resuelto.
        </p>
      </div>

      <section className="method-step">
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
        <Parties stats={votaciones} />
        <h3>Programas electorales</h3>
        <p>
          Compara tus respuestas con lo que cada partido propone en su programa para las elecciones generales del
          29 de noviembre de 2026. Cada postura documentada se apoya en una cita literal del programa, con su página; ERC y
          Junts publicaron el suyo en catalán y el BNG en gallego, y la cita se mantiene en su lengua. El de
          Podemos procede de una copia publicada en prensa, porque su web aún no lo enlazaba.
        </p>
        <Parties stats={programas} />
        <p className="method-aside">Sumar no aparece: se presenta dentro de Frente Amplio, que tiene su propio programa.</p>
      </section>

      <section className="method-step">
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
          cada tema, evitando repetir el mismo asunto. Por eso el test de {votaciones.topics} preguntas tiene una de cada tema, y
          el de {votaciones.questions} añade más rondas.
        </p>
      </section>

      {/* The heart of it, set apart: a band of the other colour, like the landing's. */}
      <section className="method-step method-band inverted">
        <h2>Cómo se calcula tu afinidad</h2>
        <p>Para cada partido, cada respuesta encaja con su posición en uno de estos grados:</p>
        <table className="method-table method-scale">
          <tbody>
            {SCALE.map(([label, value, text]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>
                  <span className="method-scale-bar" aria-hidden="true"><i style={{ width: `${Math.abs(value) * 50}%` }} data-side={value < 0 ? 'down' : 'up'} /></span>
                  {text}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Tu afinidad con un partido va de −100 a +100. Parte de 0: lo que coincides y lo que te alejas de él, con
          los grados de arriba, se compensa. +100 es haber elegido en todas tus preguntas la respuesta que más
          coincide con ese partido, y −100, la que más choca con él. Entre medias, un +40 es el 40 % de lo que
          podías coincidir con él en esas preguntas, y un −50, la mitad de lo que podías alejarte. Cada partido se
          mide contra sí mismo porque no todos se pronuncian sobre todo: así, uno que solo trata la mitad de los
          temas no queda por debajo de otro solo por hablar menos. Las preguntas en las que a un partido le dan
          igual todas las respuestas no cuentan para él, y si su afinidad se apoya en menos de la mitad de tus
          respuestas, el resultado lo avisa. El cálculo se hace en tu navegador.
        </p>
        <p>
          No es una probabilidad de voto ni dice que coincidas con todo el programa de un partido: mide cuánto se
          parecen tus respuestas a sus posiciones en estas preguntas.
        </p>
      </section>

      <section className="method-step">
        <h2>Documentado y estimado</h2>
        <p>
          Cada valor lo asignan dos modelos de lenguaje por separado, sin ver lo que ha decidido el otro. Si
          coinciden, se queda; si difieren poco, se toma el más prudente; si chocan, un tercero decide con las
          pruebas delante, y lo que no ve claro lo decide una revisión final, también con un modelo.
        </p>
        <p>
          Un valor es <strong>documentado</strong> cuando se apoya en una votación concreta o en una cita del
          programa, y <strong>estimado</strong> cuando se deduce sin una fuente explícita. Hoy:
        </p>
        <Share name="Votaciones" stats={votaciones} />
        <Share name="Programas" stats={programas} />
        <p>
          Que un valor sea estimado no quiere decir que esté mal, pero sí que hay que tomarlo con más cautela.
          Al terminar el test, en «Tus respuestas, una a una», puedes ver para cada respuesta la votación o la
          cita en la que se apoya.
        </p>
      </section>

      <section className="method-step">
        <h2>Qué ha revisado una persona</h2>
        <p>
          Es una versión alfa. Casi todo lo han producido el proceso automático y los modelos de lenguaje; una
          persona ha revisado los criterios (qué partidos entran, cómo se eligen las preguntas, cómo se cuentan
          los votos), no cada valor uno a uno. Seguimos revisando, empezando por las preguntas del test corto.
        </p>
      </section>

      <section className="method-step">
        <h2>Tus respuestas</h2>
        <p>
          No hace falta registrarse y tus respuestas no salen de tu dispositivo: no se envían ni se guardan en
          ningún servidor. La web no usa cookies ni analítica; solo recuerda el tema y el idioma que eliges y qué indicaciones ya has visto.
        </p>
      </section>

      <a className="start-test-link landing-method-link" href="/">Hacer el test<Arrow /></a>
      {/* The landing's party cubes rolling across the brand, to close (paced by main.tsx). */}
      <RollingCubes />
    </InfoPage>
  )
}
