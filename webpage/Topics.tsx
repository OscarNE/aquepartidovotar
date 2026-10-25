import { Arrow } from './Arrow'
import { pageHref } from './App'
import { InfoPage } from './Pages'

// The topic pages, generated from what the pipeline releases (public/data/README.md,
// "Topic pages"): one template, every topic. Static, read without JavaScript.
type Party = { id: string, name: string, shortName: string, color: string }
type Position = { effect: number, confidence: 'documented' | 'estimated' | 'not_stated', sources: string[] }
type Answer = { id: string, label: string, positions: Record<string, Position> }
type Question = { id: string, prompt: string, context?: string, answers: Answer[] }
type Test = { title: string, description: string, parties: string[], questions: Question[] }
type Source = {
  type: string, title: string, url: string, date?: string
  meaning?: string, quote?: string, quoteUrl?: string, votes?: Record<string, 'yes' | 'no' | 'abstain'>
}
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
const VOTE = { yes: 'votó sí', no: 'votó no', abstain: 'se abstuvo' } as const
const letter = (index: number) => String.fromCharCode(65 + index)
const date = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
export const topicHref = (id: string) => pageHref(`/dist/temas/${id}/index.html`)

// One source, as the reader needs it: what it is, the literal text when there is one,
// and the way to the original.
function SourceNote({ source, party }: { source: Source, party: string }) {
  const vote = source.type === 'vote' ? source.votes?.[party] : undefined
  return (
    <li>
      <small>{source.type === 'vote' ? `Votación del Congreso${source.date ? `, ${date(source.date)}` : ''}` : source.title}</small>
      {source.type === 'vote' && <strong>{source.title}</strong>}
      {source.meaning && <span>{source.meaning}{vote && <b> Este partido {VOTE[vote]}.</b>}</span>}
      {source.quote && <blockquote>«{source.quote}»</blockquote>}
      <a href={source.quoteUrl ?? source.url} target="_blank" rel="noopener noreferrer">Ver el original<Arrow /></a>
    </li>
  )
}

// Where each party stands on a question: the answer (or answers) it scores highest, if
// that is above zero; its sources open below.
function Stances({ question, test, parties, sources }: { question: Question, test: Test, parties: Party[], sources: Record<string, Source> }) {
  return (
    <ul className="topic-stances">
      {parties.filter((party) => test.parties.includes(party.id)).map((party) => {
        const positions = question.answers.map((answer) => answer.positions[party.id])
        const best = Math.max(...positions.map((position) => position?.effect ?? 0))
        const chosen = question.answers.flatMap((answer, index) =>
          answer.positions[party.id]?.effect === best && best > 0 ? [{ answer, index }] : [])
        const cited = [...new Set(chosen.flatMap(({ answer }) => answer.positions[party.id].sources))]
          .flatMap((id) => (sources[id] ? [sources[id]] : []))
        const estimated = chosen.some(({ answer }) => answer.positions[party.id].confidence !== 'documented')
        const row = (
          <>
            <i className="topic-swatch" style={{ background: party.color }} aria-hidden="true" />
            <span className="topic-party"><span className="topic-long">{party.name}</span><span className="topic-short" aria-hidden="true">{party.shortName}</span></span>
            {chosen.length
              ? <span className="topic-choice">{chosen.map(({ index }) => <b key={index}>{letter(index)}</b>)}{estimated && <em>estimada</em>}</span>
              : <span className="topic-choice topic-none">Sin postura clara</span>}
          </>
        )
        return (
          <li key={party.id}>
            {cited.length
              ? <details><summary>{row}</summary><ul className="topic-sources">{cited.map((source, index) => <SourceNote key={index} source={source} party={party.id} />)}</ul></details>
              : <div className="topic-row">{row}</div>}
          </li>
        )
      })}
    </ul>
  )
}

export function TopicPage({ data, index }: { data: TopicData, index: TopicIndexData }) {
  const { topic, intro } = data
  const others = index.topics.filter((other) => other.page && other.id !== topic.id)
  return (
    <InfoPage path={`/dist/temas/${topic.id}/index.html`}>
      <p className="method-kicker">Tema · {data.election.name}</p>
      <h1>{topic.name}</h1>
      <p className="method-lede">{intro?.text ?? topic.description}</p>
      <p className="topic-updated">Actualizado el {date(data.updated)}</p>
      {TESTS.filter((test) => data.tests[test].questions.length).map((id) => {
        const test = data.tests[id]
        return (
          <section key={id} className="topic-test">
            <h2>{test.title}</h2>
            <p>{test.description}</p>
            {test.questions.map((question) => (
              <article key={question.id} className="topic-question">
                <h3>{question.prompt}</h3>
                {question.context && <p className="topic-context">{question.context}</p>}
                <ol className="topic-answers">
                  {question.answers.map((answer, index) => <li key={answer.id}><b>{letter(index)}</b>{answer.label}</li>)}
                </ol>
                <p className="topic-stances-title">Dónde está cada partido</p>
                <Stances question={question} test={test} parties={data.parties} sources={data.sources} />
              </article>
            ))}
          </section>
        )
      })}
      <section className="topic-end">
        <p className="topic-note">
          Cada partido aparece junto a la respuesta que más encaja con lo que votó o propuso; «estimada» quiere
          decir que ninguna fuente lo dice de forma explícita. Toca un partido para ver en qué se basa.
        </p>
        <a className="start-test-link topic-cta" href={pageHref('/test/index.html')}>Haz el test completo</a>
        {others.length > 0 && (
          <>
            <h2>Otros temas</h2>
            <ul className="topic-list">{others.map((other) => <li key={other.id}><a href={topicHref(other.id)}>{other.name}<Arrow /></a></li>)}</ul>
          </>
        )}
      </section>
    </InfoPage>
  )
}

export function TopicIndex({ index }: { index: TopicIndexData }) {
  const topics = index.topics.filter((topic) => topic.page)
  return (
    <InfoPage path="/dist/temas/index.html">
      <p className="method-kicker">{index.election.name}</p>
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
