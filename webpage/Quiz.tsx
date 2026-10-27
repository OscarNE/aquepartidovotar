import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AnswerDebug } from './AnswerDebug'
import { Arrow } from './Arrow'
import { fitWidth } from './fitWidth'
import { GatherSquares } from './GatherSquares'
import { CoffeeIcon } from './App'
import { KOFI } from './legal'
import { PartyName, fitPartyNames } from './PartyName'
import { ResultReview } from './ResultReview'
import { RollingCubes } from './RollingCubes'
import { ShareResult } from './ShareResult'

// The site's ordenador screens (landing.css, its last block): landscape, from 1024px wide,
// no touch screen.
const ORDENADOR = '(min-width: 1024px) and (orientation: landscape) and (not (pointer: coarse))'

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

export type Party = {
  id: string
  name: string
  shortName: string
  color: string
  description: string
}

export type Vote = 'yes' | 'no' | 'abstain'

export type EvidenceSource = {
  type: 'vote' | 'program' | 'principles' | 'statement' | 'other'
  title: string
  url: string
  date?: string
  // Votes only: what voting yes meant, and how each party voted.
  meaning?: string
  votes?: Record<string, Vote>
  // Literal text; quoteUrl opens the original at that page (highlighted where supported).
  quote?: string
  quoteUrl?: string
}

export type Evidence = {
  confidence: 'documented' | 'estimated'
  // Ids in QuizData.sources.
  sources: string[]
}

// Ideological currents: a parallel profile on the same answers (see public/data/README.md).
export type Current = {
  id: string
  name: string
  shortName: string
  document: { title: string; url: string }
}

export type CurrentEvidence = {
  level: 'explicit' | 'deduced'
  // Ids in QuizData.sources.
  sources: string[]
  reasoning: string
}

export type QuizAnswer = {
  id: string
  label: string
  effects: Record<string, number>
  evidence?: Record<string, Evidence>
  currentEffects?: Record<string, number>
  currentEvidence?: Record<string, CurrentEvidence>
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
  sources: Record<string, EvidenceSource>
  currents?: Current[]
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

// A question must fit on the screen, never scrolled: the text's sizes are tried in this
// order, from the most comfortable, until it fits (landing.css reads --fit). If nothing
// fits, only the answers scroll, in their own box (.quiz-scroll, data-overflow); the
// question and the arrows stay put. Reading comes first: the text never goes below 94 %
// (answers at 15px, the site's floor for reading). The context is always folded into
// the + on the topic's line, so every question looks the same.
const FIT_STEPS = [1, 0.94]
// Where the CSS gives the answers a fixed size and lets only the question shrink (tablets,
// landing.css), it says how far with --fit-floor: the steps then go down to it.
const fitSteps = (el: HTMLElement) => {
  const floor = parseFloat(getComputedStyle(el).getPropertyValue('--fit-floor'))
  if (!(floor < FIT_STEPS[FIT_STEPS.length - 1])) return FIT_STEPS
  const steps: number[] = []
  for (let scale = 1; scale > floor + 0.001; scale -= 0.05) steps.push(Math.round(scale * 100) / 100)
  return [...steps, floor]
}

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

// Its bottom middle is the key's, and the key's + stays there, turning into the sheet's
// ×: the key does not move, it stretches up.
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
    // Its bottom on the key's (the key under the arrows), growing up from it.
    if (key && parent) {
      const [box, origin] = [key.getBoundingClientRect(), parent.getBoundingClientRect()]
      sheet.style.top = 'auto'
      sheet.style.bottom = `${origin.bottom - box.bottom}px`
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
// away, corner to corner. Coming from the end screen it first grows out of the present:
// every square of the wall starts on one of the present's squares (`from`, the one in
// the same place of the present as it is of the wall), and they burst out from the middle to their places, the page hidden behind
// them; then the wall crumbles. Then it is gone from the page. Nothing with reduced motion.
export type GiftSquare = { x: number, y: number, size: number, color: string }
const GIFT_OPEN_MS = 220
// How much the present's squares swell as it opens: `.gather[data-opening] i::before` in landing.css.
const GIFT_SWELL = 1.18
const WALL_EXPAND_MS = 460
const WALL_SPREAD_MS = 120
const WALL_CRUMBLE_MS = 380
const WALL_DIAGONAL_MS = 440

// CSS's cubic-bezier() easing, for the wall drawn by hand.
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (t: number, a: number, b: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let [lo, hi] = [0, 1]
    for (let k = 0; k < 20; k++) {
      const mid = (lo + hi) / 2
      if (at(mid, x1, x2) < x) lo = mid
      else hi = mid
    }
    return at((lo + hi) / 2, y1, y2)
  }
}
const burstEase = bezier(0.2, 0.8, 0.25, 1)
const crumbleEase = bezier(0.5, 0, 0.75, 0.4)

// Drawn on one canvas, frame by frame: a few hundred squares as page elements had to be
// styled and laid out all at once as the result came in, and the page froze for a
// moment right there.
function ResultWall({ colors, from }: { colors: string[], from: GiftSquare[] | null }) {
  const [gone, setGone] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return
    const box = el.getBoundingClientRect()
    const ratio = devicePixelRatio || 1
    el.width = Math.round(box.width * ratio)
    el.height = Math.round(box.height * ratio)
    ctx.scale(ratio, ratio)
    const page = getComputedStyle(el).getPropertyValue('--bg').trim() || '#fff'
    const cols = Math.max(10, Math.round(box.width / 36))
    const size = box.width / cols
    const rows = Math.ceil(box.height / size)
    // The square inside its tile, airy: the page's colour shows between them.
    const inner = size * 0.7
    const gift = from?.length ? from : null
    // The present's extent, to map the wall onto it.
    const span = gift && {
      left: Math.min(...gift.map((square) => square.x)), right: Math.max(...gift.map((square) => square.x)),
      top: Math.min(...gift.map((square) => square.y)), bottom: Math.max(...gift.map((square) => square.y)),
    }
    const expand = gift ? WALL_EXPAND_MS + WALL_SPREAD_MS : 0
    // The colours alternate: never the same as the square to the left or above.
    const picked: string[] = []
    const pick = (index: number) => {
      const near = [index % cols ? picked[index - 1] : '', picked[index - cols] ?? '']
      const free = colors.filter((color) => !near.includes(color))
      return (picked[index] = (free.length ? free : colors)[Math.floor(Math.random() * (free.length || colors.length))])
    }
    const tiles = Array.from({ length: cols * rows }, (_, index) => {
      const [col, row] = [index % cols, Math.floor(index / cols)]
      const [x, y] = [(col + 0.5) * size, (row + 0.5) * size]
      const crumble = expand + ((col + row) / (cols + rows)) * WALL_DIAGONAL_MS + Math.random() * 80
      const color = pick(index)
      if (!gift || !span) return { x, y, crumble, color, from: null }
      // Where this tile is in the wall, in the present.
      const [px, py] = [span.left + (x / box.width) * (span.right - span.left), span.top + (y / box.height) * (span.bottom - span.top)]
      const source = gift.reduce((best, square) =>
        Math.hypot(square.x - px, square.y - py) < Math.hypot(best.x - px, best.y - py) ? square : best)
      const out = Math.hypot(x - box.width / 2, y - box.height / 2) / Math.hypot(box.width / 2, box.height / 2)
      return { x, y, crumble, color, from: { x: source.x - box.left, y: source.y - box.top, size: source.size, at: out * WALL_SPREAD_MS } }
    })
    const end = Math.max(...tiles.map((tile) => tile.crumble)) + WALL_CRUMBLE_MS
    const square = (cx: number, cy: number, side: number, fill: string) => {
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.roundRect(cx - side / 2, cy - side / 2, side, side, side * 0.26)
      ctx.fill()
    }
    let frame = 0
    const start = performance.now()
    const draw = (now: number) => {
      const t = now - start
      ctx.clearRect(0, 0, box.width, box.height)
      // Bursting out of the present: the page hidden behind, the squares alone.
      const bursting = t < expand
      if (bursting) {
        ctx.fillStyle = page
        ctx.fillRect(0, 0, box.width, box.height)
      }
      for (const tile of tiles) {
        let [cx, cy, side] = [tile.x, tile.y, inner]
        if (tile.from && t < tile.from.at + WALL_EXPAND_MS) {
          const e = burstEase((t - tile.from.at) / WALL_EXPAND_MS)
          cx = tile.from.x + (tile.x - tile.from.x) * e
          cy = tile.from.y + (tile.y - tile.from.y) * e
          side = tile.from.size + (inner - tile.from.size) * e
        }
        const q = crumbleEase((t - tile.crumble) / WALL_CRUMBLE_MS)
        if (q >= 1) continue
        ctx.save()
        // Crumbling: drops a little, turns and shrinks away, fading.
        ctx.translate(cx, cy + 0.4 * size * q)
        ctx.rotate((25 * Math.PI / 180) * q)
        ctx.scale(1 - q, 1 - q)
        ctx.globalAlpha = 1 - 0.6 * q
        // Once tiled, its edge of page (1px over, no seams) hides the result behind.
        if (!bursting) ctx.fillRect(-size / 2 - 1, -size / 2 - 1, size + 2, size + 2)
        square(0, 0, side, tile.color)
        ctx.restore()
        ctx.fillStyle = page
      }
      if (t < end) frame = requestAnimationFrame(draw)
      else setGone(true)
    }
    ctx.fillStyle = page
    draw(start)
    return () => cancelAnimationFrame(frame)
    // Once, as it comes: the result re-rendering under it must not start it again.
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (gone || typeof window === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return null
  return <canvas ref={canvas} className="result-wall" aria-hidden="true" />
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
      for (const scale of fitSteps(el)) {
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
// The result, the test over, has the site's own header (the menu in the ✕'s place,
// on to the topics, the method, the sources) and footer: `resultHeader`, `footer`.
export function QuizExperience({ test, length, only, onExit, notice, header, resultHeader, footer }: {
  test: TestId
  length: QuizLength
  // A topic page's test: just these questions (ids), in an order of their own.
  only?: string[]
  onExit: () => void
  notice: ReactNode
  header: ReactNode
  resultHeader?: ReactNode
  footer?: ReactNode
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
  // Opening it (Ver mi resultado): the bow flies off and the squares swell a moment, then
  // the result comes, its wall bursting out of the present's squares (ResultWall).
  const [opening, setOpening] = useState(false)
  const giftFrom = useRef<GiftSquare[] | null>(null)
  const openGift = () => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setFinished(true)
    setOpening(true)
    setTimeout(() => {
      // Where its squares are at the last moment (the wave stopped as it opened), swollen
      // (GIFT_SWELL, drawn inside their boxes): where the wall starts from.
      giftFrom.current = [...document.querySelectorAll<HTMLElement>('.gather i')].map((el) => {
        const box = el.getBoundingClientRect()
        return { x: box.left + box.width / 2, y: box.top + box.height / 2, size: box.width * GIFT_SWELL, color: el.style.getPropertyValue('--c') }
      })
      setOpening(false)
      setFinished(true)
    }, GIFT_OPEN_MS)
  }
  const goToEnd = () => {
    navFrom.current = [...document.querySelectorAll('.quiz-question .quiz-nav > *')].map((el) => el.getBoundingClientRect())
    setAtEnd(true)
  }
  const [showAllResults, setShowAllResults] = useState(false)
  const [debugEnabled, setDebugEnabled] = useState(false)
  const [contextOpen, setContextOpen] = useState(false)
  const [contextSheet, closeContext] = useContextSheet(contextOpen, () => setContextOpen(false))
  // The note by the + (phones and tablets), once per browser: a mark in its own storage,
  // only "seen", like the result's notes (ReviewCoach.tsx); never leaves the device.
  const [contextHint, setContextHint] = useState(() => {
    try { return localStorage.getItem('context-hint-seen') !== '1' } catch { return true }
  })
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

  const questions = useMemo(() => {
    if (!data) return []
    if (!only) return shuffledQuiz(data.questions, length)
    return shuffled(data.questions.filter((question) => only.includes(question.id)))
      .map((question) => ({ ...question, answers: shuffled(question.answers) }))
  }, [data, length, only])
  // Marked as seen once it is really on the screen (the first question has a context).
  const hintShown = contextHint && currentIndex === 0 && !finished && !atEnd && !!questions[0]?.context
  useEffect(() => {
    if (hintShown) try { localStorage.setItem('context-hint-seen', '1') } catch { /* Storage may be disabled. */ }
  }, [hintShown])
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

  // Each party's initials, and its full name where it fits (PartyName); and the lines
  // over and under the winner as wide as the headline, edge to edge (data-fit). Again as
  // a review question opens: its names had no width while closed.
  useLayoutEffect(() => {
    if (!finished) return
    const fit = () => {
      fitPartyNames()
      fitWidth()
    }
    fit()
    document.fonts?.ready.then(fit)
    addEventListener('resize', fit)
    document.addEventListener('toggle', fit, true)
    return () => {
      removeEventListener('resize', fit)
      document.removeEventListener('toggle', fit, true)
    }
  }, [finished])
  const rankingRef = useRef<HTMLOListElement>(null)
  // Unfolding the ranking only adds names there: only those are fitted again, not the
  // review's hundreds.
  useLayoutEffect(() => {
    const list = rankingRef.current
    if (finished && list) fitPartyNames(list)
  }, [finished, showAllResults])

  // Unfolding or folding the ranking slides (not on ordenador: below): the list's height goes from the old to the
  // new one, and what is under it follows, instead of jumping (the new rows' own entrance
  // is landing.css). Measured before the change (toggleRanking) and after it (here).
  const rankingFrom = useRef<number | null>(null)
  const toggleRanking = () => {
    rankingFrom.current = rankingRef.current?.offsetHeight ?? null
    setShowAllResults((value) => !value)
  }
  useLayoutEffect(() => {
    const list = rankingRef.current
    const from = rankingFrom.current
    rankingFrom.current = null
    if (!list || from === null || matchMedia(ORDENADOR).matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const to = list.offsetHeight
    if (from === to) return
    list.style.height = `${from}px`
    list.style.overflow = 'hidden'
    list.getBoundingClientRect() // the old height drawn first, so the change transitions
    list.style.transition = 'height .45s cubic-bezier(.25, .8, .25, 1)'
    list.style.height = `${to}px`
    const done = () => { list.style.removeProperty('height'); list.style.removeProperty('overflow'); list.style.removeProperty('transition') }
    const timer = setTimeout(done, 480)
    return () => { clearTimeout(timer); done() }
  }, [showAllResults])

  // Showing all the parties or only the first, the ranking's column (on ordenador, centred
  // on its own: landing.css) slides from where it was to its new place, instead of jumping.
  // Only on ordenador (landing.css's block of the same name), where the list sits beside the
  // winner; elsewhere the list grows in place, as it was.
  // Its key («Ver los 9 partidos») glides too, inside it, to where the list now ends, and
  // its words change with a fade.
  const rankingSide = useRef<HTMLDivElement>(null)
  const rankingTop = useRef<{ side: number, key: number } | null>(null)
  useLayoutEffect(() => {
    const side = rankingSide.current
    const key = side?.querySelector<HTMLElement>('.quiz-result-more')
    const before = rankingTop.current
    rankingTop.current = null
    if (!side || !before || !matchMedia(ORDENADOR).matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timing = { duration: 420, easing: 'cubic-bezier(.2, .7, .2, 1)' }
    // Both measured before anything moves (an animation applies at once, and the key's
    // place would include the column's).
    const sideTop = side.getBoundingClientRect().top
    const keyTop = key?.getBoundingClientRect().top
    const shift = before.side - sideTop
    if (Math.abs(shift) > 1) side.animate([{ translate: `0 ${shift}px` }, { translate: '0 0' }], timing)
    if (!key || keyTop === undefined) return
    const keyShift = before.key - (keyTop - sideTop)
    key.animate([{ translate: `0 ${keyShift}px` }, { translate: '0 0' }], timing)
    key.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' })
  }, [showAllResults])

  // Folding them back, the parties after the fifth leave (fading up, the last first)
  // before the list shrinks; unfolding, they come in from the CSS.
  const toggleAllResults = () => {
    const fold = () => {
      const side = rankingSide.current
      const top = side?.getBoundingClientRect().top ?? 0
      const key = side?.querySelector('.quiz-result-more')?.getBoundingClientRect().top ?? top
      rankingTop.current = side ? { side: top, key: key - top } : null
      toggleRanking()
    }
    const leaving = showAllResults ? [...(rankingSide.current?.querySelectorAll<HTMLElement>('.quiz-ranking > li:nth-child(n + 6)') ?? [])] : []
    if (!leaving.length || !matchMedia(ORDENADOR).matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return fold()
    const outs = leaving.reverse().map((item, index) => item.animate(
      [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 -8px' }],
      { duration: 200, delay: index * 40, easing: 'ease-in', fill: 'forwards' },
    ))
    Promise.all(outs.map((out) => out.finished)).then(fold, fold)
  }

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
    giftFrom.current = null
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
        <GatherSquares colors={giftColors} settled={giftSeen.current} opening={opening} onOpen={openGift} />
        {/* Where the arrows were: back, to the last question, and the rest of the row for
            the result. */}
        <nav className="quiz-nav quiz-end-nav" aria-label="Final del test">
          <button type="button" onClick={() => { giftSeen.current = true; setAtEnd(false) }} aria-label="Volver a la última pregunta">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7" /></svg>
          </button>
          <button type="button" className="quiz-end-go" onClick={openGift} disabled={opening}>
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
    // Under the winner, what its score means: in how many of your answers you agree with
    // it (they add to it).
    const agreed = best ? questions.filter((item) => (item.answers.find((answer) => answer.id === answers[item.id])?.effects[best.id] ?? 0) > 0).length : 0
    const standing = `Coincides en ${agreed} de tus ${questions.length} respuestas`

    // The result, in the site's language: the closest party as the headline, then the
    // ranking, each party with its colour, bar and score on its own line; the bars grow
    // one after the other. Repeating is the main key, by the thumb.
    return (
      <>
      {notice}{resultHeader ?? header}
      <main className="quiz-stage">
      <section
        className="quiz-result"
        aria-live="polite"
        aria-labelledby="quiz-result-title"
        style={giftFrom.current ? { '--after-wall': '.8s' } as CSSProperties : undefined}
      >
        <ResultWall colors={wallColors} from={giftFrom.current} />
        {/* The first screen, together: on ordenador it fills the screen in two columns
            (landing.css); elsewhere the box steps aside (display: contents). */}
        <div className="quiz-result-first">
        <div className="quiz-result-main">
        {/* What the result is measured against, the test's own words. */}
        <p className="quiz-result-eyebrow" data-fit><span>{test === 'programas' ? 'Según sus programas electorales' : 'Según las votaciones del Congreso'}</span></p>
        <div className="quiz-result-head">
          <h1 id="quiz-result-title">
            <i className="quiz-result-swatch" style={{ backgroundColor: best?.color }} aria-hidden="true" />
            {best && <PartyName party={best} />}
          </h1>
          <p className="quiz-result-score"><strong>{best?.similarity}</strong><span>/100</span></p>
        </div>
        <p className="quiz-result-meta" data-fit><span>{standing}</span></p>
        </div>

        <div ref={rankingSide} className="quiz-result-side">
        <ol ref={rankingRef} className="quiz-ranking" aria-label="Afinidad con cada partido">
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
          <button className="quiz-result-more" type="button" onClick={toggleAllResults}>
            {showAllResults ? 'Ver solo los primeros' : `Ver los ${results.length} partidos`}<Arrow />
          </button>
        )}
        </div>

        {/* Sharing first, by the thumb: the result as a card with the brand. */}
        {/* The disclaimer where it is needed, by the result, above the ways to share it. */}
        <ShareResult results={results} testTitle={data.metadata.test?.title ?? test}>
          <p className="quiz-result-note">
            Este resultado compara afinidad política; no predice qué partido deberías votar.
            {data.metadata.status !== 'published' && ' La metodología y los datos siguen en revisión.'}
          </p>
        </ShareResult>
        {/* The hook to what is below, on the first screen: the question everyone asks. */}
        <button
          className="quiz-why"
          type="button"
          onClick={() => document.getElementById('quiz-review-title')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}
        >
          ¿Por qué te ha salido {best?.shortName}?<Arrow />
        </button>
        </div>
        {/* Why: each answer, what it added to each party and the original behind it. */}
        <ResultReview questions={questions} answers={answers} parties={results} sources={data.sources}>
          {/* At the foot of the band, right before the footer: the two ways on, as keys. */}
          <div className="quiz-result-actions">
            <button className="start-test-link" type="button" onClick={restart}>Repetir el test</button>
            <button className="start-test-link" type="button" onClick={onExit}>Volver al inicio</button>
          </div>
          {/* A quiet word under them, not a key: the coffee, for whoever found it useful. */}
          <div className="quiz-review-coffee">
            <p>¿Te ha sido útil?</p>
            <a className="coffee-key" href={KOFI.url} target="_blank" rel="noopener noreferrer"><CoffeeIcon className="coffee-key-icon" />Invítanos a un café</a>
          </div>
          {/* And the landing's party cubes rolling across the brand, to close. */}
          <RollingCubes />
        </ResultReview>
      </section>
      </main>
      {footer}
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
      <div className="quiz-topic-row">
        <p className="quiz-topic">{question.topic}</p>
      </div>

      <div className="quiz-copy" key={`question-${question.id}`}>
        <h1 id="quiz-prompt">{question.prompt}</h1>
        {DEBUG_TOOL && debugEnabled && <code className="debug-id">{question.id} · nivel {question.level ?? '—'}</code>}
      </div>

      {/* On ordenador there is room: the context always in view under the question, with
          its label (landing.css); the + and its sheet are the phone's and tablet's. */}
      {question.context && (
        <div className="quiz-context-inline" key={`context-${question.id}`}>
          <p className="quiz-context-eyebrow">Contexto</p>
          <p>{question.context}</p>
        </div>
      )}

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
          <Fragment key={answer.id}>
          <button
            className="quiz-answer"
            type="button"
            role="radio"
            aria-checked={selectedAnswer === answer.id}
            onClick={() => choose(answer.id)}
          >
            <span>
              {/* The letter inside the text, not in a column of its own: the room goes to the text. */}
              <b className="quiz-answer-key" aria-hidden="true">{String.fromCharCode(65 + index)}</b>
              {answer.label}
            </span>
          </button>
          {/* Each answer's score per party and, on click, the evidence behind it. */}
          {DEBUG_TOOL && debugEnabled && <AnswerDebug answer={answer} parties={data.parties} sources={data.sources} />}
          </Fragment>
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

      {/* The context's key under the arrows, by the thumb, in the room left below them;
          on the first question a note over it points at it until it is used or the
          question is answered. */}
      <div className="quiz-context-dock">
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
            El contexto de cada pregunta, aquí
          </p>
        )}
      </div>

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
