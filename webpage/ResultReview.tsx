import type { Party, QuizAnswer } from './Quiz'
import { PartyName } from './PartyName'
import { SourceNote, type Source } from './SourceNote'

type Question = { id: string, prompt: string, answers: QuizAnswer[] }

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
  return (
    <section id="quiz-review" className="quiz-review inverted" aria-labelledby="quiz-review-title">
      {/* Edge to edge, as the lede under it, justified (data-fit). */}
      <h2 id="quiz-review-title" data-fit><span>Tus respuestas, una a una</span></h2>
      <p className="quiz-review-lede">Qué sumó o restó cada respuesta a cada partido, y en qué se basa. Toca un partido para ver la fuente original.</p>
      <ol className="quiz-review-list">
        {questions.map((question, number) => {
          const index = question.answers.findIndex((answer) => answer.id === answers[question.id])
          const chosen = question.answers[index]
          if (!chosen) return null
          const evidence = chosen.evidence ?? {}
          const moved = parties.filter((party) => (chosen.effects[party.id] ?? 0) !== 0)
          return (
            <li key={question.id}>
              <details>
                <summary>
                  <span className="quiz-review-number">{number + 1}</span>
                  <span className="quiz-review-question">
                    <strong>{question.prompt}</strong>
                    <span><b>{String.fromCharCode(65 + index)}</b> {chosen.label}</span>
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
