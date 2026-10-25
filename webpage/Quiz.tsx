import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Arrow } from './Arrow'
import { GatherSquares } from './GatherSquares'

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

function shuffled<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// The first N questions of the file (seleccion.csv decides which), in an order of their
// own each time, and each one's answers too: no position favours an answer or a topic.
// The file's order takes one question per topic per round, so the shuffle stays within
// each round, and a round never starts with the topic the previous one ended with:
// the topics stay spread.
function shuffledQuiz(all: Question[], length: number): Question[] {
  const picked = all.slice(0, length)
  const round = new Set(all.map((question) => question.topic)).size || picked.length
  const order: Question[] = []
  for (let start = 0; start < picked.length; start += round) {
    const next = shuffled(picked.slice(start, start + round))
    const clash = next.findIndex((question) => question.topic !== order.at(-1)?.topic)
    if (clash > 0) [next[0], next[clash]] = [next[clash], next[0]]
    order.push(...next)
  }
  return order.map((question) => ({ ...question, answers: shuffled(question.answers) }))
}

// The party's full name, or its short one (PSOE, PP…) where there is no room for it:
// the headline on phones, a ranking line it does not fit (landing.css). Screen readers
// always get the full one.
function PartyName({ party }: { party: Party }) {
  return (
    <>
      <span className="party-name-long">{party.name}</span>
      <span className="party-name-short" aria-hidden="true">{party.shortName}</span>
    </>
  )
}

function datasetLabel(data: QuizData) {
  if (data.metadata.status === 'published') return `Versión ${data.metadata.version}`
  if (data.metadata.status === 'dummy-data') return 'Datos de demostración'
  return 'Datos alfa en revisión'
}

// A question must fit on the screen, never scrolled: the text's sizes are tried in this
// order, from the most comfortable, until it fits (landing.css reads --fit). If nothing
// fits, only the answers scroll, in their own box (.quiz-scroll, data-overflow); the
// question and the arrows stay put. Reading comes first: the text never goes below 88 %
// (answers at 14px). The context is always folded into the + on the topic's line, so
// every question looks the same.
const FIT_STEPS = [1, 0.94, 0.88]

const ADVANCE_MS = 380

// A tool for whoever reviews the data: each answer's points per party. Hidden: only in
// development and with ?debug in the address (docs/seo-contexto.md).
// For whoever edits the result screen: with ?final in the address, in development only,
// the test opens straight on the result, answered at random (App.tsx picks the test from
// the page: #votaciones or programas, 20 questions). See docs/seo-contexto.md.
export const JUMP_TO_RESULT = import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('final')
// The same for the stop just before it (Has terminado el test): ?fin.
export const JUMP_TO_END = import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('fin')

const DEBUG_TOOL = import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug')

// The question, the answers and the context are justified, but not where it would leave holes: a text with a line
// whose spaces would each have to grow by more than this (in em) to fill it, set ragged,
// is left ragged (data-ragged).
const JUSTIFY_MAX_GAP = 0.45

function justifyWhereItReads(root: HTMLElement) {
  for (const text of root.querySelectorAll<HTMLElement>('.quiz-copy h1, .quiz-answer > span, .quiz-context-sheet p')) {
    text.dataset.ragged = ''
    const style = getComputedStyle(text)
    const textRight = text.getBoundingClientRect().right - parseFloat(style.paddingRight)
    const em = parseFloat(style.fontSize)
    // Each line's words, from where each one is drawn.
    const lines = new Map<number, { left: number, right: number, words: number }>()
    const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const word of (node.textContent ?? '').matchAll(/\S+/g)) {
        range.setStart(node, word.index)
        range.setEnd(node, word.index + word[0].length)
        for (const rect of range.getClientRects()) {
          // The bigger letter starts a little higher: same line within half an em.
          const top = [...lines.keys()].find((key) => Math.abs(key - rect.top) < em / 2) ?? rect.top
          const line = lines.get(top)
          if (line) Object.assign(line, { left: Math.min(line.left, rect.left), right: Math.max(line.right, rect.right), words: line.words + 1 })
          else lines.set(top, { left: rect.left, right: rect.right, words: 1 })
        }
      }
    }
    const holes = [...lines.values()].slice(0, -1).some(({ right, words }) =>
      (textRight - right) / Math.max(words - 1, 1) > JUSTIFY_MAX_GAP * em)
    if (!holes) delete text.dataset.ragged
  }
}

// The context's sheet is the + key itself growing: from the key's box, edge and shadow
// to the sheet's, the text fading in once there is room for it; closing, the other way.
// null when there is nothing to animate (reduced motion, no key).
function morphFromKey(sheet: HTMLElement): Keyframe[] | null {
  const key = sheet.parentElement?.querySelector<HTMLElement>('.quiz-context-open')
  const parent = sheet.offsetParent
  if (!key || !parent || matchMedia('(prefers-reduced-motion: reduce)').matches) return null
  const origin = parent.getBoundingClientRect()
  const frame = (el: HTMLElement): Keyframe => {
    const box = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    return {
      top: `${box.top - origin.top}px`, left: `${box.left - origin.left}px`, right: 'auto',
      // The padding too: the sheet's would keep it from getting as small as the key.
      width: `${box.width}px`, height: `${box.height}px`, padding: style.padding, overflow: 'hidden',
      borderRadius: style.borderTopLeftRadius, borderColor: style.borderTopColor, boxShadow: style.boxShadow,
    }
  }
  return [frame(key), frame(sheet)]
}

const fadeIn: Keyframe[] = [{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }]

// Its top right corner is the key's, and the key's + stays in that corner, turning into
// the sheet's ×: the key does not move, it stretches.
const turnIntoClose: Keyframe[] = [{ rotate: '0deg' }, { rotate: '45deg' }]

// The page dims behind the sheet, so the eye goes to it.
const scrimOf = (sheet: HTMLElement) =>
  sheet.previousElementSibling?.matches('.quiz-context-scrim') ? sheet.previousElementSibling : null

function useContextSheet(open: boolean, onClosed: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const sheet = ref.current
    if (!open || !sheet) return
    const key = sheet.parentElement?.querySelector<HTMLElement>('.quiz-context-open')
    const parent = sheet.offsetParent
    if (key && parent) {
      const [box, origin] = [key.getBoundingClientRect(), parent.getBoundingClientRect()]
      sheet.style.top = `${box.top - origin.top}px`
      sheet.style.right = `${origin.right - box.right}px`
    }
    justifyWhereItReads(sheet)
    const frames = morphFromKey(sheet)
    if (!frames) return
    const timing = { duration: 380, easing: 'cubic-bezier(.2, .8, .2, 1)' }
    scrimOf(sheet)?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' })
    sheet.animate(frames, timing)
    for (const child of sheet.children) {
      if (child.matches('.quiz-context-close')) child.querySelector('svg')?.animate(turnIntoClose, timing)
      else child.animate(fadeIn, timing)
    }
  }, [open])
  // Closing lands softly into the key (it slows down at the end, not speeds up: speeding
  // up, it was a snap), the text gone first; the key, back, gives a small pop as it
  // takes the sheet in.
  const close = () => {
    const sheet = ref.current
    const frames = sheet && morphFromKey(sheet)
    if (!sheet || !frames) return onClosed()
    const timing = { duration: 340, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' as const }
    scrimOf(sheet)?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out', fill: 'forwards' })
    for (const child of sheet.children) {
      if (child.matches('.quiz-context-close')) child.querySelector('svg')?.animate([...turnIntoClose].reverse(), timing)
      else child.animate([{ opacity: 1 }, { opacity: 0, offset: 0.35 }, { opacity: 0 }], timing)
    }
    const key = sheet.parentElement?.querySelector<HTMLElement>('.quiz-context-open')
    const landed = () => {
      onClosed()
      key?.animate([{ scale: '1.12' }, { scale: '1' }], { duration: 260, easing: 'cubic-bezier(.3, 1.6, .5, 1)' })
    }
    sheet.animate([...frames].reverse(), timing).finished.then(landed, onClosed)
  }
  return [ref, close] as const
}

// The result is uncovered by a wall of squares in the parties' colours that crumbles
// away, corner to corner, in under a second; then it is gone from the page. Nothing
// with reduced motion.
const WALL_MS = 950

function ResultWall({ colors }: { colors: string[] }) {
  const [gone, setGone] = useState(false)
  const { cols, cells } = useMemo(() => {
    if (typeof window === 'undefined') return { cols: 0, cells: [] }
    const cols = Math.max(10, Math.round(innerWidth / 36))
    const rows = Math.ceil(innerHeight / (innerWidth / cols))
    const cells = Array.from({ length: cols * rows }, (_, index) => {
      const [col, row] = [index % cols, Math.floor(index / cols)]
      return {
        color: colors[Math.floor(Math.random() * colors.length)],
        delay: ((col + row) / (cols + rows)) * 520 + Math.random() * 90,
      }
    })
    return { cols, cells }
  }, [colors])
  useEffect(() => {
    const timer = setTimeout(() => setGone(true), WALL_MS)
    return () => clearTimeout(timer)
  }, [])
  if (gone || cells.length === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return null
  return (
    <div className="result-wall" style={{ '--cols': cols } as CSSProperties} aria-hidden="true">
      {cells.map((cell, index) => (
        <i key={index} style={{ color: cell.color, animationDelay: `${cell.delay}ms` }} />
      ))}
    </div>
  )
}

function useFit(key: string | undefined) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // From the layout (the answers' bottom in the scroll box), not scrollHeight: their
    // entrance moves them (a transform), which would count as overflow.
    const fits = () => {
      const box = el.querySelector<HTMLElement>('.quiz-scroll')
      const lastChild = box?.querySelector<HTMLElement>('.quiz-answers')
      if (!box || !lastChild) return true
      return lastChild.offsetTop + lastChild.offsetHeight <= box.clientHeight + 0.5
    }
    const fit = () => {
      delete el.dataset.overflow
      el.querySelector('.quiz-scroll')?.scrollTo(0, 0)
      for (const scale of FIT_STEPS) {
        el.style.setProperty('--fit', String(scale))
        if (fits()) return justifyWhereItReads(el)
      }
      el.dataset.overflow = ''
      justifyWhereItReads(el)
    }
    fit()
    document.fonts?.ready.then(fit)
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [key])
  return ref
}

// `notice` and `header` are the site's (App.tsx), on every screen of the quiz: the data
// predate the election, and a screenshot must say where the test is.
export function QuizExperience({ test, length, onExit, notice, header }: {
  test: TestId
  length: QuizLength
  onExit: () => void
  notice: ReactNode
  header: ReactNode
}) {
  const chrome = <>{notice}{header}</>
  const [data, setData] = useState<QuizData | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<AnswerMap>({})
  const [finished, setFinished] = useState(false)
  // After the last answer, a stop before the result: the test does not end by surprise.
  // Its keys grow out of the question's (where they were, taken as it goes): the back
  // arrow slides to its place, the forward one stretches into Ver mi resultado over the
  // count, which fades.
  const [atEnd, setAtEnd] = useState(false)
  const navFrom = useRef<DOMRect[] | null>(null)
  // The present is unwrapped once: back and forth again, it is already there.
  const giftSeen = useRef(false)
  const goToEnd = () => {
    navFrom.current = [...document.querySelectorAll('.quiz-question .quiz-nav > *')].map((el) => el.getBoundingClientRect())
    setAtEnd(true)
  }
  const [showAllResults, setShowAllResults] = useState(false)
  const [debugEnabled, setDebugEnabled] = useState(false)
  const [contextOpen, setContextOpen] = useState(false)
  const [contextSheet, closeContext] = useContextSheet(contextOpen, () => setContextOpen(false))
  const [contextHint, setContextHint] = useState(true)
  const advance = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(advance.current), [])

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/quiz-${test}.json`)
      .then((response) => {
        if (!response.ok) throw new Error('Quiz data could not be loaded')
        return response.json() as Promise<QuizData>
      })
      .then(setData)
      .catch(() => setLoadError(true))
  }, [test])

  const questions = useMemo(() => (data ? shuffledQuiz(data.questions, length) : []), [data, length])
  // The present's squares: the parties' colours at random, one per question, chosen once.
  const giftColors = useMemo(() => {
    const colors = data?.parties.map((party) => party.color) ?? []
    return questions.map(() => colors[Math.floor(Math.random() * colors.length)])
  }, [data, questions])

  useLayoutEffect(() => {
    const from = navFrom.current
    navFrom.current = null
    const nav = document.querySelector('.quiz-end-nav')
    if (!atEnd || !from || from.length < 3 || !nav || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const [back, count, next] = from
    const [backKey, goKey] = nav.querySelectorAll<HTMLElement>(':scope > button')
    const timing = { duration: 520, easing: 'cubic-bezier(.3, 1.25, .4, 1)' }
    const slide = (el: HTMLElement, old: DOMRect) => {
      const now = el.getBoundingClientRect()
      return { translate: `${old.left - now.left}px ${old.top - now.top}px`, width: `${old.width}px` }
    }
    backKey.animate([slide(backKey, back), { translate: '0 0', width: `${backKey.offsetWidth}px` }], timing)
    goKey.animate([{ ...slide(goKey, next), flex: 'none' }, { translate: '0 0', width: `${goKey.offsetWidth}px`, flex: 'none' }], timing)
    goKey.querySelector('svg')?.animate([{ opacity: 1 }, { opacity: 0, offset: 0.3 }, { opacity: 0 }], timing)
    goKey.querySelector('span')?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], timing)
    // The count, gone with the question: a copy where it was, fading.
    const ghost = document.createElement('span')
    ghost.className = 'quiz-count quiz-end-ghost'
    ghost.textContent = `${questions.length} / ${questions.length}`
    const box = nav.getBoundingClientRect()
    Object.assign(ghost.style, { left: `${count.left - box.left}px`, top: `${count.top - box.top}px`, width: `${count.width}px`, height: `${count.height}px` })
    nav.append(ghost)
    ghost.animate([{ opacity: 1, scale: '1' }, { opacity: 0, scale: '.8' }], { duration: 200, easing: 'ease-in', fill: 'forwards' })
      .finished.then(() => ghost.remove(), () => ghost.remove())
  }, [atEnd, questions.length])

  const questionId = finished || atEnd ? undefined : questions[currentIndex]?.id
  const fit = useFit(`${questionId}-${debugEnabled}`)
  useEffect(() => setContextOpen(false), [questionId])
  useEffect(() => { if (currentIndex > 0) setContextHint(false) }, [currentIndex])

  useEffect(() => {
    if (!(JUMP_TO_RESULT || JUMP_TO_END) || questions.length === 0) return
    setAnswers(Object.fromEntries(questions.map((question) =>
      [question.id, question.answers[Math.floor(Math.random() * question.answers.length)].id])))
    setCurrentIndex(questions.length - 1)
    if (JUMP_TO_RESULT) setFinished(true)
    else setAtEnd(true)
  }, [questions])

  // In the ranking, each party's full name when it fits on its line, its short one when
  // not (data-short, landing.css); the headline is short on phones regardless.
  useLayoutEffect(() => {
    if (!finished) return
    const fit = () => {
      for (const name of document.querySelectorAll<HTMLElement>('.quiz-ranking-name')) {
        delete name.dataset.short
        if (name.scrollWidth > name.clientWidth) name.dataset.short = ''
      }
    }
    fit()
    document.fonts?.ready.then(fit)
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [finished, showAllResults])

  const results = useMemo(
    () => (data ? calculateResults(data, questions, answers) : []),
    [data, questions, answers],
  )

  if (loadError) {
    return (
      <>
        {chrome}
        <main className="quiz-stage">
          <div className="quiz-state" role="alert">
            <strong>No se ha podido cargar el cuestionario.</strong>
            <span>Vuelve al inicio e inténtalo de nuevo en unos momentos.</span>
            <button className="start-test-link" type="button" onClick={onExit}>Volver al inicio</button>
          </div>
        </main>
      </>
    )
  }

  if (!data || questions.length === 0) {
    return (
      <>
        {chrome}
        <main className="quiz-stage">
          <div className="quiz-state quiz-loading" aria-live="polite">Cargando cuestionario…</div>
        </main>
      </>
    )
  }

  const question = questions[currentIndex]
  const selectedAnswer = answers[question.id]
  const progress = ((currentIndex + 1) / questions.length) * 100

  const restart = () => {
    setAnswers({})
    setCurrentIndex(0)
    setFinished(false)
    setAtEnd(false)
    giftSeen.current = false
    setShowAllResults(false)
  }

  if (atEnd && !finished) {
    // The stop before the result: every question answered, the result one key away, and
    // the way back to change something.
    return (
      <>
      {chrome}
      <i className="quiz-progress" aria-hidden="true"><b style={{ width: '100%' }} /></i>
      <main className="quiz-stage">
      <section className="quiz-end" aria-labelledby="quiz-end-title">
        <p className="quiz-result-eyebrow">{questions.length} de {questions.length} respondidas</p>
        <h1 id="quiz-end-title">¡Has terminado el test!</h1>
        <p className="quiz-end-note">Puedes ver ya tu resultado o volver atrás para cambiar alguna respuesta.</p>
        {/* The answers just given, gathered (not sorted: that is the result), in the middle
            as the landing's cube. */}
        <GatherSquares colors={giftColors} settled={giftSeen.current} />
        {/* Where the arrows were: back, to the last question, and the rest of the row for
            the result. */}
        <nav className="quiz-nav quiz-end-nav" aria-label="Final del test">
          <button type="button" onClick={() => { giftSeen.current = true; setAtEnd(false) }} aria-label="Volver a la última pregunta">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7" /></svg>
          </button>
          <button type="button" className="quiz-end-go" onClick={() => setFinished(true)}>
            <span>Ver mi resultado</span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7" /></svg>
          </button>
        </nav>
      </section>
      </main>
      </>
    )
  }

  if (finished) {
    const visibleResults = showAllResults ? results : results.slice(0, 5)
    const best = results[0]
    const wallColors = results.map((party) => party.color)

    // The result, in the site's language: the closest party as the headline, then the
    // ranking, each party with its colour, bar and score on its own line; the bars grow
    // one after the other. Repeating is the main key, by the thumb.
    return (
      <>
      {chrome}
      <main className="quiz-stage">
      <section className="quiz-result" aria-live="polite" aria-labelledby="quiz-result-title">
        <ResultWall colors={wallColors} />
        <p className="quiz-result-eyebrow">Tu coincidencia más cercana</p>
        <div className="quiz-result-head">
          <h1 id="quiz-result-title">
            <i className="quiz-result-swatch" style={{ backgroundColor: best?.color }} aria-hidden="true" />
            {best && <PartyName party={best} />}
          </h1>
          <p className="quiz-result-score"><strong>{best?.similarity}</strong><span>/100</span></p>
        </div>
        <p className="quiz-result-meta">{data.metadata.test?.title ?? test} · {datasetLabel(data)}</p>

        <ol className="quiz-ranking" aria-label="Afinidad con cada partido">
          {visibleResults.map((party, index) => (
            <li key={party.id} style={{ '--i': index } as CSSProperties}>
              <i className="quiz-result-swatch" style={{ backgroundColor: party.color }} aria-hidden="true" />
              <span className="quiz-ranking-name"><PartyName party={party} /></span>
              <b>{party.similarity}</b>
              <span className="quiz-ranking-bar" aria-hidden="true">
                <i style={{ width: `${party.similarity}%`, backgroundColor: party.color }} />
              </span>
            </li>
          ))}
        </ol>

        {results.length > 5 && (
          <button className="quiz-result-more" type="button" onClick={() => setShowAllResults((value) => !value)}>
            {showAllResults ? 'Ver solo los primeros' : `Ver los ${results.length} partidos`}<Arrow />
          </button>
        )}

        <p className="quiz-result-note">
          Este resultado compara afinidad política; no predice qué partido deberías votar.
          {data.metadata.status !== 'published' && ' La metodología y los datos siguen en revisión.'}
        </p>
        <div className="quiz-result-actions">
          <button className="start-test-link" type="button" onClick={restart}>Repetir el test</button>
          <button className="quiz-result-home" type="button" onClick={onExit}>Volver al inicio</button>
        </div>
      </section>
      </main>
      </>
    )
  }

  // Choosing an answer moves on by itself, once the choice has been seen; the arrows at
  // the bottom go back and forth.
  const last = currentIndex === questions.length - 1
  const choose = (answerId: string) => {
    setAnswers((current) => ({ ...current, [question.id]: answerId }))
    clearTimeout(advance.current)
    advance.current = setTimeout(() => {
      if (currentIndex === questions.length - 1) goToEnd()
      else setCurrentIndex(currentIndex + 1)
    }, ADVANCE_MS)
  }
  return (
    <>
    {notice}
    {header}
    {/* The progress, the header's bottom edge. */}
    <i className="quiz-progress" aria-hidden="true"><b style={{ width: `${progress}%` }} /></i>
    <main className="quiz-stage">
    <section ref={fit} className="quiz-question" aria-labelledby="quiz-prompt">
      {/* The topic, and at the other end of its line the context's key: always in the
          same place. On the first question, a note points at it until it is used or the
          question is answered. */}
      <div className="quiz-topic-row">
        <p className="quiz-topic">{question.topic}</p>
        {question.context && (
          <button
            type="button"
            className="quiz-context-open"
            onClick={() => { setContextOpen(true); setContextHint(false) }}
            aria-label="Ver el contexto"
            title="Contexto"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          </button>
        )}
        {contextHint && currentIndex === 0 && question.context && (
          <p className="quiz-context-hint" onClick={() => setContextHint(false)}>
            Toca <b>+</b> para leer el contexto de cada pregunta
          </p>
        )}
      </div>

      <div className="quiz-copy" key={`question-${question.id}`}>
        <h1 id="quiz-prompt">{question.prompt}</h1>
      </div>

      {DEBUG_TOOL && (
        <label className="quiz-debug-toggle">
          <input
            type="checkbox"
            checked={debugEnabled}
            onChange={(event) => setDebugEnabled(event.target.checked)}
          />
          Depuración
        </label>
      )}

      {/* The answers; they scroll here, under the finger, when they do not fit (useFit). */}
      <div className="quiz-scroll">
      <div className="quiz-answers" key={`answers-${question.id}`} role="radiogroup" aria-labelledby="quiz-prompt">
        {question.answers.map((answer, index) => (
          <button
            className="quiz-answer"
            key={answer.id}
            type="button"
            role="radio"
            aria-checked={selectedAnswer === answer.id}
            onClick={() => choose(answer.id)}
          >
            <span>
              {/* The letter inside the text, not in a column of its own: the room goes to the text. */}
              <b className="quiz-answer-key" aria-hidden="true">{String.fromCharCode(65 + index)}</b>
              {answer.label}
              {DEBUG_TOOL && debugEnabled && (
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
          </button>
        ))}
      </div>
      </div>

      {/* Back and forth by the thumb, the count between. Forward only to a question
          already answered (after going back): choosing an answer moves on by itself. */}
      <nav className="quiz-nav" aria-label="Preguntas">
        <button
          type="button"
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex((index) => index - 1)}
          aria-label="Pregunta anterior"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7" /></svg>
        </button>
        <span className="quiz-count" aria-live="polite">
          <span className="sr-only">Pregunta </span>{currentIndex + 1}<span aria-hidden="true"> / </span><span className="sr-only"> de </span>{questions.length}
        </span>
        <button
          type="button"
          disabled={!selectedAnswer}
          onClick={() => (last ? goToEnd() : setCurrentIndex((index) => index + 1))}
          aria-label={last ? 'Terminar' : 'Pregunta siguiente'}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7" /></svg>
        </button>
      </nav>

      {contextOpen && question.context && <div className="quiz-context-scrim" onClick={closeContext} aria-hidden="true" />}
      {contextOpen && question.context && (
        <div
          className="quiz-context-sheet"
          role="dialog"
          aria-label="Contexto de la pregunta"
          ref={contextSheet}
        >
          <button type="button" className="quiz-context-close" onClick={closeContext} aria-label="Cerrar el contexto">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          </button>
          <p>{question.context}</p>
          <button type="button" className="quiz-context-done" onClick={closeContext}>Cerrar</button>
        </div>
      )}
    </section>
    </main>
    </>
  )
}
