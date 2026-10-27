import { Arrow } from './Arrow'
import { FallingBlocks } from './FallingBlocks'
import { TopicFigure } from './TopicFigure'
import { pageHref } from './SiteChrome'
import { InfoPage } from './Pages'
import { TESTS as QUIZ_TESTS } from './Quiz'
import { longDate as date, type Source } from './SourceNote'
import { StickerSlots } from './Stickers'

// The topic pages, generated from what the pipeline releases (public/data/README.md,
// "Topic pages"): one template, every topic. Static, read without JavaScript.
type Party = { id: string, name: string, shortName: string, color: string }
type Position = { effect: number, confidence: 'documented' | 'estimated' | 'not_stated', sources: string[] }
type Answer = { id: string, label: string, positions: Record<string, Position> }
type Question = { id: string, prompt: string, context?: string, answers: Answer[] }
type Test = { title: string, description: string, parties: string[], questions: Question[] }
export type TopicData = {
  election: { id: string, name: string, date: string }
  topic: { id: string, name: string, description: string }
  parties: Party[]
  tests: Record<'votaciones' | 'programas', Test>
  sources: Record<string, Source>
  intro?: { text: string, summary: string }
  indexable: boolean
  updated: string
}
export type TopicIndexData = {
  election: { id: string, name: string, date: string }
  tests: Record<string, { title: string, description: string }>
  topics: { id: string, name: string, description: string, questions: Record<string, number>, page: boolean }[]
}

// The order the tests are shown in: what was voted, then what was promised.
const TESTS = ['votaciones', 'programas'] as const
// What the pages rest on, said plainly at the top: not the coming election's manifestos
// (the data's election is the one being prepared for, see eleccion.toml), but what the
// tests cover today. TODO: from the data (metadata.test), like TESTS in Quiz.tsx; until
// then, change it with them when the 29N manifestos come in.
const BASIS = 'Programas de las generales de 2023 y votaciones del Congreso de la XV legislatura (2023–2026)'

// The topics already reviewed and open (the same two as the menu, NAV_ITEMS in SiteChrome.tsx);
// the rest show as coming.
const READY = ['vivienda', 'inmigracion']

// A topic's name inside a sentence: its first letter in lower case, unless the first word
// is an acronym («UE y política exterior», «LGTBI…» stay as they are).
const inSentence = (name: string) => {
  const first = name.split(' ')[0]
  return first.length > 1 && first === first.toUpperCase() ? name : name.charAt(0).toLowerCase() + name.slice(1)
}

export const topicHref = (id: string) => pageHref(`/dist/temas/${id}/`)


export function TopicPage({ data, index }: { data: TopicData, index: TopicIndexData }) {
  const { topic, intro } = data
  // The other topics: the open ones first (they lead somewhere), then the coming ones,
  // each group in the index's own order.
  const others = index.topics
    .filter((other) => other.page && other.id !== topic.id)
    .sort((a, b) => Number(READY.includes(b.id)) - Number(READY.includes(a.id)))
  return (
    <InfoPage path={`/dist/temas/${topic.id}/`}>
      {/* Before anything, where the reader stands: under the name, when it was last
          updated (the subtitle) and what it rests on; then the lede. */}
      {/* A topic's figure, where it has one, first: on tablet over the name, small; on
          ordenador its grid area places it beside the head (landing.css). Inmigración's, its
          stream of falling cubes (FallingBlocks.tsx). */}
      {topic.id === 'inmigracion' ? <FallingBlocks /> : <TopicFigure topic={topic.id} />}
      <h1>{topic.name}</h1>
      <p className="topic-updated">Actualizado el {date(data.updated)}</p>
      <p className="topic-basis">{BASIS}.</p>
      <p className="method-lede">{intro?.text ?? topic.description}</p>
      {/* The tests, a band of the other colour, like the result's review: what they are and
          what they give, then each with its key. */}
      <div className="topic-tests inverted">
      <section className="topic-tests-intro">
        <h2>Ponte a prueba en este tema</h2>
        <p>
          Dos tests cortos con las preguntas de {inSentence(topic.name)}. Al terminar verás con qué partido
          coincides más y en qué se basa.
        </p>
      </section>
      {/* The tests as on the landing (its classes, its look): the parties' squares, the
          number and name, what it compares, the key with how many questions, the period.
          The key opens the site's test on this topic's questions (main.tsx reads
          data-topic-test and data-questions). */}
      <ol className="test-source-list topic-sources-list">
        {QUIZ_TESTS.filter((item) => data.tests[item.id].questions.length).map((item, index) => {
          const questions = data.tests[item.id].questions
          return (
            <li key={item.id} className="test-source">
              <div className="test-source-head"><StickerSlots test={index} /></div>
              <h2>{item.heading}</h2>
              <div className="test-source-details">
                <div>
                  <p>{item.pitch}</p>
                  <div className="test-source-start" role="group" aria-labelledby={`start-${item.id}`}>
                    <span id={`start-${item.id}`}>Hacer test de {item.shortTitle.toLowerCase()}</span>
                    <button type="button" data-topic-test={item.id} data-questions={questions.map((question) => question.id).join(',')}>
                      <strong>{questions.length}</strong> {questions.length === 1 ? 'pregunta' : 'preguntas'}
                    </button>
                  </div>
                  <p className="test-source-period">{item.period}</p>
                </div>
              </div>
            </li>
          )
        })}
      </ol>
      {/* And the whole test, closing the band. */}
      <a className="start-test-link topic-cta" href={pageHref('/test/')}>Haz el test completo</a>
      </div>
      {others.length > 0 && (
        <section className="topic-end">
          <h2>Otros temas</h2>
          {/* What the project is and where it is going, plainly: no promise of where or when. */}
          <p className="topic-note">
            <strong>Vota Mejor</strong> es una iniciativa en marcha. Estamos preparando el resto de temas con el mismo método que
            este: preguntas concretas y, detrás de cada postura, la votación del Congreso o la cita del programa en
            la que se apoya.
          </p>
          <a className="topic-method-link" href={pageHref('/dist/metodologia/')}>Cómo lo hacemos<Arrow /></a>
          {/* The reviewed ones lead on; the others say so, with no link. */}
          <ul className="topic-list">
            {others.map((other) => (
              <li key={other.id}>
                {READY.includes(other.id)
                  ? <a href={topicHref(other.id)}>{other.name}<Arrow /></a>
                  : <span className="topic-soon">{other.name}<b>Próximamente</b></span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </InfoPage>
  )
}

export function TopicIndex({ index }: { index: TopicIndexData }) {
  const topics = index.topics.filter((topic) => topic.page)
  return (
    <InfoPage path="/dist/temas/">
      <p className="method-kicker">{BASIS}</p>
      <h1>Temas</h1>
      <p className="method-lede">
        Qué ha votado y qué propone cada partido, tema a tema, con las mismas preguntas del test y sus fuentes.
      </p>
      <ul className="topic-list topic-index">
        {topics.map((topic) => (
          <li key={topic.id}>
            <a href={topicHref(topic.id)}><span><strong>{topic.name}</strong><small>{topic.description}</small></span><Arrow /></a>
          </li>
        ))}
      </ul>
    </InfoPage>
  )
}
