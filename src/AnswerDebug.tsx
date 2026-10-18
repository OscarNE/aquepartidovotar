import { useState } from 'react'
import type { Evidence, Party, QuizAnswer } from './Quiz'

const VOTE_LABEL: Record<string, string> = { yes: 'votó sí', no: 'votó no', abstain: 'se abstuvo' }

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

function formatScore(score: number) {
  return score > 0 ? `+${score}` : String(score)
}

// Development-only view of one answer: its score per party, and on click the
// evidence the pipeline released for that cell.
export function AnswerDebug({ answer, parties }: { answer: QuizAnswer; parties: Party[] }) {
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
        />
      )}
    </div>
  )
}

function EvidencePanel({ party, score, evidence }: { party: Party; score: number; evidence?: Evidence }) {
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
          {evidence.sources.map((source, index) => (
            <li key={`${source.url}-${index}`}>
              <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a>
              <span className="evidence-meta">
                {[SOURCE_LABEL[source.type] ?? source.type, source.date, source.vote && `${party.shortName} ${VOTE_LABEL[source.vote] ?? source.vote}`]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              {source.quote && <blockquote>{source.quote}</blockquote>}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
