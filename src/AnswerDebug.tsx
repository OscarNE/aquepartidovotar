import { useState } from 'react'
import type { Evidence, EvidenceSource, Party, QuizAnswer, Vote } from './Quiz'

const VOTE_LABEL: Record<Vote, string> = { yes: 'votó sí', no: 'votó no', abstain: 'se abstuvo' }

const SOURCE_LABEL: Record<string, string> = {
  vote: 'votación',
  program: 'programa',
  statement: 'declaración',
  other: 'otra',
}

const CONFIDENCE_LABEL: Record<Evidence['confidence'], string> = {
  documented: 'Documentada',
  estimated: 'Estimada: ninguna fuente lo dice explícitamente',
}

// "#page=15" (possibly followed by ":~:text=…") -> ", p. 15".
function pageLabel(url: string) {
  const page = /#page=(\d+)/.exec(url)?.[1]
  return page ? `, p. ${page}` : ''
}

function formatScore(score: number) {
  return score > 0 ? `+${score}` : String(score)
}

// Development-only view of one answer: its score per party, and on click the
// evidence the pipeline released for that cell.
export function AnswerDebug({ answer, parties, sources }: {
  answer: QuizAnswer
  parties: Party[]
  sources: Record<string, EvidenceSource>
}) {
  const [openParty, setOpenParty] = useState<string | null>(null)
  const party = parties.find((item) => item.id === openParty)

  return (
    <div className="answer-debug">
      <code className="debug-id">{answer.id}</code>
      <div className="answer-scores">
        {parties.map((item) => {
          const score = answer.effects[item.id] ?? 0
          const confidence = answer.evidence?.[item.id]?.confidence ?? 'missing'
          return (
            <button
              className={`answer-score ${confidence}${openParty === item.id ? ' open' : ''}`}
              key={item.id}
              type="button"
              title={`${item.name}: ver por qué`}
              aria-expanded={openParty === item.id}
              onClick={() => setOpenParty((current) => (current === item.id ? null : item.id))}
            >
              {item.shortName}: {formatScore(score)}
              {confidence === 'estimated' && <sup aria-label="estimada">~</sup>}
            </button>
          )
        })}
      </div>
      {party && (
        <EvidencePanel
          party={party}
          score={answer.effects[party.id] ?? 0}
          evidence={answer.evidence?.[party.id]}
          sources={sources}
        />
      )}
    </div>
  )
}

function EvidencePanel({ party, score, evidence, sources }: {
  party: Party
  score: number
  evidence?: Evidence
  sources: Record<string, EvidenceSource>
}) {
  return (
    <div className="evidence-panel">
      <div className="evidence-heading">
        <span className="party-dot" style={{ backgroundColor: party.color }} aria-hidden="true" />
        <strong>{party.name}</strong>
        <b>{formatScore(score)}</b>
        <span className={evidence ? `evidence-confidence ${evidence.confidence}` : 'evidence-confidence missing'}>
          {evidence ? CONFIDENCE_LABEL[evidence.confidence] : 'Sin evidencia en los datos'}
        </span>
      </div>
      {evidence && evidence.sources.length === 0 && <p className="evidence-empty">No hay fuentes.</p>}
      {evidence && evidence.sources.length > 0 && (
        <ol className="evidence-sources">
          {evidence.sources.map((id) => {
            const source = sources[id]
            const vote = source.votes?.[party.id]
            return (
              <li key={id}>
                <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a>
                <span className="evidence-meta">
                  {[SOURCE_LABEL[source.type] ?? source.type, source.date, vote && `${party.shortName} ${VOTE_LABEL[vote]}`]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                {source.meaning && <span className="evidence-meaning">{source.meaning}</span>}
                {source.quote && <blockquote>{source.quote}</blockquote>}
                {source.quoteUrl && (
                  <a className="evidence-original" href={source.quoteUrl} target="_blank" rel="noreferrer">
                    Ver en el original{pageLabel(source.quoteUrl)}
                  </a>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
