import { useState } from 'react'
import type { Party, QuizAnswer } from './Quiz'
import { PartyName } from './PartyName'
import { SourceNote, type Source } from './SourceNote'

type Question = { id: string, topic?: string, prompt: string, answers: QuizAnswer[] }

// For the search: lower case, no accents ("energia" finds "energía").
const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

const signed = (effect: number) => (effect > 0 ? `+${effect}` : `−${-effect}`)

// The result explained: each question with the answer chosen, what it added to or took
// from each party (the ranking's order) and, under each party, the original it rests
// on. Built from the evidence the pipeline releases with every answer.
export function ResultReview({ questions, answers, parties, sources }: {
  questions: Question[]
  answers: Record<string, string>
  parties: Party[]
  sources: Record<string, Source>
}) {
  const [query, setQuery] = useState('')
  const words = plain(query).split(/\s+/).filter(Boolean)
  // A question shows if every word is in its topic, its prompt or the answer chosen.
  const shown = (question: Question) => {
    if (!words.length) return true
    const chosen = question.answers.find((answer) => answer.id === answers[question.id])
    const text = plain(`${question.topic ?? ''} ${question.prompt} ${chosen?.label ?? ''}`)
    return words.every((word) => text.includes(word))
  }
  const found = questions.filter(shown).length
  return (
    <section id="quiz-review" className="quiz-review inverted" aria-labelledby="quiz-review-title">
      {/* Edge to edge, as the lede under it, justified (data-fit). */}
      <h2 id="quiz-review-title" data-fit><span>Tus respuestas, una a una</span></h2>
      <p className="quiz-review-lede">Qué sumó o restó cada respuesta a cada partido, y en qué se basa. Toca un partido para ver la fuente original.</p>
      {/* Search first, then the questions in a box of their own that scrolls: the rest
          of the page (and its footer) is one flick away, not fifty questions. */}
      <div className="quiz-review-tools">
      <label className="quiz-review-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
        <span className="sr-only">Buscar en tus respuestas</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar: vivienda, IVA…" />
      </label>
      <p className="quiz-review-count" aria-live="polite">
        {words.length ? (found ? `${found} de ${questions.length} preguntas` : 'Ninguna pregunta con esas palabras') : `${questions.length} preguntas`}
      </p>
      </div>
      <ol className="quiz-review-list">
        {questions.map((question, number) => {
          if (!shown(question)) return null
          const index = question.answers.findIndex((answer) => answer.id === answers[question.id])
          const chosen = question.answers[index]
          if (!chosen) return null
          const evidence = chosen.evidence ?? {}
          const moved = parties.filter((party) => (chosen.effects[party.id] ?? 0) !== 0)
          return (
            <li key={question.id}>
              <details>
                {/* Its number on a line of its own, the question and the answer chosen, then
                    a key to open it, on its own line too. */}
                <summary>
                  <span className="quiz-review-number">{String(number + 1).padStart(2, '0')}</span>
                  <strong>{question.prompt}</strong>
                  <span className="quiz-review-answer"><b>{String.fromCharCode(65 + index)}</b> {chosen.label}</span>
                  {/* The key on a long light tray, edge to edge, centred on it. */}
                  <span className="quiz-review-tray" aria-hidden="true">
                    <span className="quiz-review-open"><svg viewBox="0 0 24 24"><path d="M5 12h14" /><path className="vertical" d="M12 5v14" /></svg></span>
                  </span>
                </summary>
                {moved.length === 0
                  ? <p className="quiz-review-none">Esta respuesta no suma ni resta a ningún partido.</p>
                  : (
                    <ul className="quiz-review-parties">
                      {moved.map((party) => {
                        const effect = chosen.effects[party.id]
                        const cell = evidence[party.id]
                        const cited = (cell?.sources ?? []).flatMap((id) => (sources[id] ? [sources[id]] : []))
                        const row = (
                          <>
                            <i style={{ background: party.color }} aria-hidden="true" />
                            <span className="quiz-review-party"><PartyName party={party} /></span>
                            {cell?.confidence === 'estimated' && <em>estimada</em>}
                            <b className={effect > 0 ? 'up' : 'down'}>{signed(effect)}</b>
                          </>
                        )
                        return (
                          <li key={party.id}>
                            {cited.length
                              ? <details><summary>{row}</summary><ul className="quiz-review-sources">{cited.map((source, at) => <SourceNote key={at} source={source} party={party.id} />)}</ul></details>
                              : <div className="quiz-review-row">{row}</div>}
                          </li>
                        )
                      })}
                    </ul>
                  )}
              </details>
            </li>
          )
        })}
      </ol>
      <p className="quiz-review-note">«Estimada»: ninguna fuente lo dice de forma explícita; es una deducción a partir de lo que el partido sí ha votado o escrito. A los partidos que no aparecen, esa respuesta no les suma ni les resta.</p>
    </section>
  )
}
