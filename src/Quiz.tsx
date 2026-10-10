import { useEffect, useMemo, useState } from 'react'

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
}

type QuizData = {
  metadata: {
    title: string
    version: string
    status: string
  }
  scoring: {
    minEffect: number
    maxEffect: number
  }
  parties: Party[]
  questions: Question[]
}

type AnswerMap = Record<string, string>

function calculateResults(data: QuizData, answers: AnswerMap) {
  const maximum = data.questions.length * Math.max(
    Math.abs(data.scoring.minEffect),
    Math.abs(data.scoring.maxEffect),
  )

  return data.parties
    .map((party) => {
      const rawScore = data.questions.reduce((total, question) => {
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

export function QuizExperience() {
  const [data, setData] = useState<QuizData | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<AnswerMap>({})
  const [finished, setFinished] = useState(false)

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/quiz.json`)
      .then((response) => {
        if (!response.ok) throw new Error('Quiz data could not be loaded')
        return response.json() as Promise<QuizData>
      })
      .then(setData)
      .catch(() => setLoadError(true))
  }, [])

  const results = useMemo(
    () => (data ? calculateResults(data, answers) : []),
    [data, answers],
  )

  if (loadError) {
    return (
      <div className="question-card quiz-state" role="alert">
        <strong>No se ha podido cargar el cuestionario.</strong>
        <span>Comprueba que el archivo <code>public/data/quiz.json</code> existe y contiene JSON válido.</span>
      </div>
    )
  }

  if (!data) {
    return <div className="question-card quiz-state" aria-live="polite">Cargando cuestionario…</div>
  }

  const question = data.questions[currentIndex]
  const selectedAnswer = answers[question.id]
  const progress = ((currentIndex + 1) / data.questions.length) * 100

  const restart = () => {
    setAnswers({})
    setCurrentIndex(0)
    setFinished(false)
  }

  if (finished) {
    return (
      <div className="question-card quiz-results" aria-live="polite">
        <div className="question-meta">
          <span>Resultado de demostración</span>
          <span>Datos ficticios · {data.metadata.version}</span>
        </div>
        <div className="quiz-result-heading">
          <div>
            <p className="result-kicker">Tu coincidencia más cercana</p>
            <h3>{results[0]?.name}</h3>
            <p>{results[0]?.description}</p>
          </div>
          <div className="quiz-score">
            <strong>{results[0]?.similarity}</strong><span>/100</span>
          </div>
        </div>

        <div className="ranking" aria-label="Clasificación de afinidad">
          {results.map((party, index) => (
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

        <p className="quiz-disclaimer">
          Este resultado utiliza partidos y puntuaciones ficticias para probar la interfaz.
          No representa una recomendación política real.
        </p>
        <button className="quiz-link-button" type="button" onClick={restart}>Repetir el cuestionario</button>
      </div>
    )
  }

  return (
    <div className="question-card">
      <div className="question-meta">
        <span>Cuestionario de demostración</span>
        <span>{question.topic} · {currentIndex + 1} de {data.questions.length}</span>
      </div>
      <div className="quiz-progress" aria-label={`Progreso: ${Math.round(progress)}%`}>
        <span style={{ width: `${progress}%` }} />
      </div>
      <h3>{question.prompt}</h3>
      {question.context && <p className="question-context">{question.context}</p>}

      <div className="options" role="radiogroup" aria-label="Elige una respuesta">
        {question.answers.map((answer) => (
          <button
            className={selectedAnswer === answer.id ? 'option selected' : 'option'}
            key={answer.id}
            type="button"
            role="radio"
            aria-checked={selectedAnswer === answer.id}
            onClick={() => setAnswers((current) => ({ ...current, [question.id]: answer.id }))}
          >
            <span className="radio" aria-hidden="true" />
            {answer.label}
          </button>
        ))}
      </div>

      <div className="quiz-controls">
        <button
          className="quiz-link-button"
          type="button"
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex((index) => index - 1)}
        >
          Anterior
        </button>
        <button
          className="button button-primary"
          type="button"
          disabled={!selectedAnswer}
          onClick={() => {
            if (currentIndex === data.questions.length - 1) setFinished(true)
            else setCurrentIndex((index) => index + 1)
          }}
        >
          {currentIndex === data.questions.length - 1 ? 'Ver resultado' : 'Siguiente'} <span aria-hidden="true">→</span>
        </button>
      </div>
      <p className="data-source-note">Contenido cargado desde <code>public/data/quiz.json</code></p>
    </div>
  )
}
