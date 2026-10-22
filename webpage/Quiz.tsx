import { useEffect, useMemo, useState } from 'react'

export type TestId = 'votaciones' | 'programas'
export type QuizLength = 20 | 50

// How the landing presents each test, in this order. Kept here so the landing does
// not download both quiz files just to show them.
export const TESTS: {
  id: TestId
  shortTitle: string
  heading: string
  pitch: string
  // TODO: should come from metadata.test, so updating the data updates the landing.
  period: string
}[] = [
  {
    id: 'programas',
    shortTitle: 'Programas',
    heading: 'Programas electorales',
    pitch: 'Compara tus elecciones con las propuestas recogidas en los programas de cada partido.',
    period: 'Programas de las generales de 2023',
  },
  {
    id: 'votaciones',
    shortTitle: 'Votaciones',
    heading: 'Votaciones del Congreso',
    pitch: 'Contrasta tus preferencias con las posiciones registradas en las votaciones parlamentarias.',
    period: 'XV legislatura · 2023–2026',
  },
]

// 20 is one question per topic: the selection takes one from each of the 20 topics per round.
export const QUIZ_LENGTHS: QuizLength[] = [20, 50]

type Party = {
  id: string
  name: string
  shortName: string
  color: string
  description: string
}

type QuizAnswer = {
  id: string
  label: string
  effects: Record<string, number>
}

type Question = {
  id: string
  topic: string
  prompt: string
  context?: string
  answers: QuizAnswer[]
  level?: number
}

type QuizData = {
  metadata: {
    title: string
    version: string
    status: 'dummy-data' | 'draft' | 'published' | string
    test?: {
      id: string
      title: string
      description: string
      levels: number[]
    }
  }
  scoring: {
    minEffect: number
    maxEffect: number
  }
  parties: Party[]
  questions: Question[]
}

type AnswerMap = Record<string, string>

function calculateResults(data: QuizData, questions: Question[], answers: AnswerMap) {
  const maximum = questions.length * Math.max(
    Math.abs(data.scoring.minEffect),
    Math.abs(data.scoring.maxEffect),
  )

  return data.parties
    .map((party) => {
      const rawScore = questions.reduce((total, question) => {
        const answer = question.answers.find((item) => item.id === answers[question.id])
        return total + (answer?.effects[party.id] ?? 0)
      }, 0)
      const similarity = maximum === 0
        ? 50
        : Math.round(((rawScore + maximum) / (maximum * 2)) * 100)

      return { ...party, rawScore, similarity }
    })
    .sort((a, b) => b.rawScore - a.rawScore)
}

function datasetLabel(data: QuizData) {
  if (data.metadata.status === 'published') return `Versión ${data.metadata.version}`
  if (data.metadata.status === 'dummy-data') return 'Datos de demostración'
  return 'Datos alfa en revisión'
}

export function QuizExperience({ test, length, onExit }: {
  test: TestId
  length: QuizLength
  onExit: () => void
}) {
  const [data, setData] = useState<QuizData | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<AnswerMap>({})
  const [finished, setFinished] = useState(false)
  const [showAllResults, setShowAllResults] = useState(false)
  const [debugEnabled, setDebugEnabled] = useState(false)

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/quiz-${test}.json`)
      .then((response) => {
        if (!response.ok) throw new Error('Quiz data could not be loaded')
        return response.json() as Promise<QuizData>
      })
      .then(setData)
      .catch(() => setLoadError(true))
  }, [test])

  // The file order already spreads topics, so a length N is the first N questions.
  const questions = useMemo(() => (data ? data.questions.slice(0, length) : []), [data, length])

  const results = useMemo(
    () => (data ? calculateResults(data, questions, answers) : []),
    [data, questions, answers],
  )

  if (loadError) {
    return (
      <div className="quiz-card quiz-state" role="alert">
        <strong>No se ha podido cargar el cuestionario.</strong>
        <span>Vuelve al inicio e inténtalo de nuevo en unos momentos.</span>
        <button className="text-button" type="button" onClick={onExit}>Volver al inicio</button>
      </div>
    )
  }

  if (!data || questions.length === 0) {
    return <div className="quiz-card quiz-state" aria-live="polite">Cargando cuestionario…</div>
  }

  const question = questions[currentIndex]
  const selectedAnswer = answers[question.id]
  const progress = ((currentIndex + 1) / questions.length) * 100

  const restart = () => {
    setAnswers({})
    setCurrentIndex(0)
    setFinished(false)
    setShowAllResults(false)
  }

  if (finished) {
    const visibleResults = showAllResults ? results : results.slice(0, 5)

    return (
      <section className="quiz-card result-card" aria-live="polite">
        <div className="quiz-meta">
          <span>Resultado orientativo · {data.metadata.test?.title ?? test}</span>
          <span>{datasetLabel(data)}</span>
        </div>
        <div className="result-heading">
          <div>
            <p>Tu coincidencia más cercana</p>
            <h1>{results[0]?.name}</h1>
            <span>{results[0]?.description}</span>
          </div>
          <div className="result-score">
            <strong>{results[0]?.similarity}</strong>
            <span>sobre 100</span>
          </div>
        </div>

        <div className="ranking" aria-label="Clasificación de afinidad">
          {visibleResults.map((party, index) => (
            <div className="ranking-row" key={party.id}>
              <span className="rank">{index + 1}</span>
              <span className="party-dot" style={{ backgroundColor: party.color }} aria-hidden="true" />
              <strong>{party.name}</strong>
              <span className="ranking-bar" aria-hidden="true">
                <i style={{ width: `${party.similarity}%`, backgroundColor: party.color }} />
              </span>
              <b>{party.similarity}</b>
            </div>
          ))}
        </div>

        {results.length > 5 && (
          <button className="show-results" type="button" onClick={() => setShowAllResults((value) => !value)}>
            {showAllResults ? 'Mostrar solo los primeros' : `Ver los ${results.length} partidos`}
          </button>
        )}

        <p className="result-note">
          Este resultado compara afinidad política; no predice qué partido deberías votar.
          {data.metadata.status !== 'published' && ' La metodología y los datos siguen en revisión.'}
        </p>
        <div className="result-actions">
          <button className="text-button" type="button" onClick={onExit}>Volver al inicio</button>
          <button className="solid-button" type="button" onClick={restart}>Repetir el test</button>
        </div>
      </section>
    )
  }

  return (
    <section className="quiz-card">
      <div className="quiz-meta">
        <span>{question.topic}</span>
        <span>Pregunta {currentIndex + 1} de {questions.length}</span>
      </div>
      <div className="progress-track" aria-label={`Progreso: ${Math.round(progress)}%`}>
        <span style={{ width: `${progress}%` }} />
      </div>

      <div className="question-copy" key={`question-${question.id}`}>
        <h1>{question.prompt}</h1>
        {question.context && <p>{question.context}</p>}
      </div>

      {import.meta.env.DEV && (
        <label className="quiz-debug-toggle">
          <input
            type="checkbox"
            checked={debugEnabled}
            onChange={(event) => setDebugEnabled(event.target.checked)}
          />
          Depuración: mostrar puntuaciones por partido
        </label>
      )}

      <div className="answer-list" key={`answers-${question.id}`} role="radiogroup" aria-label="Elige una respuesta">
        {question.answers.map((answer, index) => (
          <button
            className={selectedAnswer === answer.id ? 'answer selected' : 'answer'}
            key={answer.id}
            type="button"
            role="radio"
            aria-checked={selectedAnswer === answer.id}
            onClick={() => setAnswers((current) => ({ ...current, [question.id]: answer.id }))}
          >
            <span className="answer-key" aria-hidden="true">{String.fromCharCode(65 + index)}</span>
            <span className="answer-content">
              <span>{answer.label}</span>
              {import.meta.env.DEV && debugEnabled && (
                <span className="answer-scores">
                  {data.parties.map((party) => {
                    const score = answer.effects[party.id] ?? 0
                    return (
                      <span className="answer-score" key={party.id} title={party.name}>
                        {party.shortName}: {score > 0 ? `+${score}` : score}
                      </span>
                    )
                  })}
                </span>
              )}
            </span>
            <i aria-hidden="true" />
          </button>
        ))}
      </div>

      <div className="quiz-controls">
        <button
          className="text-button"
          type="button"
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex((index) => index - 1)}
        >
          ← Anterior
        </button>
        <button
          className="solid-button"
          type="button"
          disabled={!selectedAnswer}
          onClick={() => {
            if (currentIndex === questions.length - 1) setFinished(true)
            else setCurrentIndex((index) => index + 1)
          }}
        >
          {currentIndex === questions.length - 1 ? 'Ver resultado' : 'Siguiente'} →
        </button>
      </div>
    </section>
  )
}
