import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Party, QuizAnswer } from './Quiz'
import { AnswerDice } from './AnswerDice'
import { CoffeeIcon } from './SiteChrome'
import { KOFI } from './legal'
import { PartyName } from './PartyName'
import { ReviewCoach } from './ReviewCoach'
import { EFFECT_WORDS } from './score'
import { SourceNote, type Source } from './SourceNote'

type Question = { id: string, topic?: string, prompt: string, answers: QuizAnswer[] }

// For the search: lower case, no accents ("energia" finds "energía").
const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

// The way out of a question the test has no other for (Quiz.tsx): an answer like the rest,
// but it moves no party and does not count in the result.
export const UNSURE: QuizAnswer = { id: '__unsure', label: 'No lo tengo claro', effects: {}, evidence: {} }

// The result explained: each question with the answer chosen, how it stands with each
// party (the ranking's order), in words (EFFECT_WORDS), and, under each party, the
// original it rests on. Built from the evidence the pipeline releases with every answer.
// `children`: what closes the band, at its foot (the result's last keys, Quiz.tsx).
// Drawn again only when its data changes: it is most of the result's page (some two
// thousand elements), and redrawing it on every change above (unfolding the ranking)
// held the screen ~140ms. Its children are not compared: they are the same keys each time.
export const ResultReview = memo(function ResultReview({ questions, answers, parties, sources, children }: {
  questions: Question[]
  answers: Record<string, string>
  parties: Party[]
  sources: Record<string, Source>
  children?: ReactNode
}) {
  const [query, setQuery] = useState('')
  // A party's key: only the answers that added to it or took from it, its row first.
  const [byParty, setByParty] = useState<string | null>(null)
  const chosenOf = (question: Question) => question.answers.find((answer) => answer.id === answers[question.id])
    ?? (answers[question.id] === UNSURE.id ? UNSURE : undefined)
  // The keys, in the ranking's order: the parties some answer moved.
  const moving = useMemo(() => parties.filter((item) => questions.some((question) => (chosenOf(question)?.effects[item.id] ?? 0) !== 0)),
    [questions, answers, parties]) // eslint-disable-line react-hooks/exhaustive-deps
  // One colour per answer, in the test's order: the party it added most to, one at random
  // if it added as much to several, not the first in the ranking every time (none if it
  // added to nobody: one cube fewer). The dice (AnswerDice).
  const answerColors = useMemo(() => {
    const picks: Party[] = []
    for (const question of questions) {
      const effects = question.answers.find((answer) => answer.id === answers[question.id])?.effects
      if (!effects) continue
      const most = Math.max(...parties.map((party) => effects[party.id] ?? 0))
      const best = parties.filter((party) => (effects[party.id] ?? 0) === most)
      if (most > 0) picks.push(best[Math.floor(Math.random() * best.length)])
    }
    return picks.map((party) => party.color)
  }, [questions, answers, parties])
  const list = useRef<HTMLOListElement>(null)
  // Whatever opens (a question, a party's sources) is brought into view, the list and the
  // page scrolling as little as needed, and never past its top: a panel taller than the
  // room shows from its top, the rest read by scrolling on (the rule for every panel
  // that opens).
  useEffect(() => {
    const box = list.current
    if (!box) return
    const air = 12
    // How far to scroll a view [top, bottom] so [from, to] is in it, its top first.
    const shift = (from: number, to: number, top: number, bottom: number) => {
      if (from < top + air) return from - top - air
      if (to > bottom - air) return Math.min(to - bottom + air, from - top - air)
      return 0
    }
    const reveal = (event: Event) => {
      const opened = event.target as HTMLDetailsElement
      // Closing one closes what was open inside it: opened again, it starts folded.
      if (!opened.open) {
        opened.querySelectorAll<HTMLDetailsElement>('details[open]').forEach((inner) => { inner.open = false })
        return
      }
      requestAnimationFrame(() => {
        const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
        const rect = opened.getBoundingClientRect()
        const area = box.getBoundingClientRect()
        // The list first, only as far as it can go (what it cannot do, the page does).
        const wanted = shift(rect.top, rect.bottom, area.top, area.bottom)
        const inList = Math.max(-box.scrollTop, Math.min(wanted, box.scrollHeight - box.clientHeight - box.scrollTop))
        if (inList) box.scrollBy({ top: inList, behavior })
        // Then the page, for where it will be once the list has moved, clipped to the
        // list's box: under the header (it stays on screen), above the screen's bottom.
        const header = Math.max(document.querySelector('.landing-header')?.getBoundingClientRect().bottom ?? 0, 0)
        const from = Math.max(rect.top - inList, area.top)
        const to = Math.min(rect.bottom - inList, area.bottom)
        const onPage = shift(from, to, header, innerHeight)
        if (onPage) window.scrollBy({ top: onPage, behavior })
      })
    }
    box.addEventListener('toggle', reveal, true)
    return () => box.removeEventListener('toggle', reveal, true)
  }, [])
  const words = plain(query).split(/\s+/).filter(Boolean)
  // A question shows if every word is in its topic, its prompt or the answer chosen, and,
  // with a party's key down, if that answer moved that party.
  const shown = (question: Question) => {
    const chosen = chosenOf(question)
    if (byParty && !(chosen?.effects[byParty] ?? 0)) return false
    if (!words.length) return true
    const text = plain(`${question.topic ?? ''} ${question.prompt} ${chosen?.label ?? ''}`)
    return words.every((word) => text.includes(word))
  }
  const found = questions.filter(shown).length
  return (
    <section id="quiz-review" className="quiz-review inverted" aria-labelledby="quiz-review-title">
      <ReviewCoach list={list} />
      {/* Edge to edge, as the lede under it, justified (data-fit). */}
      <h2 id="quiz-review-title" data-fit><span>Tus respuestas, una a una</span></h2>
      <p className="quiz-review-lede">Cómo encaja cada respuesta con cada partido, y en qué se basa. Toca un partido para ver la fuente original.</p>
      {/* Your answers as dice thrown beside the title (ordenador only, landing.css). */}
      <AnswerDice colors={answerColors} />
      {/* Search first, then the questions in a box of their own that scrolls: the rest
          of the page (and its footer) is one flick away, not fifty questions. */}
      <div className="quiz-review-tools">
      <label className="quiz-review-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
        <span className="sr-only">Buscar en tus respuestas</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar: vivienda, IVA…" />
      </label>
      <p className="quiz-review-count" aria-live="polite">
        {words.length || byParty ? (found ? `${found} de ${questions.length} preguntas` : 'Ninguna pregunta con esas palabras') : `${questions.length} preguntas`}
      </p>
      <div className="quiz-review-filter" role="group" aria-label="Ver solo las respuestas que influyeron en un partido">
        {moving.map((item) => (
          <button key={item.id} type="button" aria-pressed={byParty === item.id} onClick={() => setByParty(byParty === item.id ? null : item.id)} title={item.name}>
            <i style={{ background: item.color }} aria-hidden="true" />{item.shortName}
          </button>
        ))}
      </div>
      </div>
      <ol ref={list} className="quiz-review-list">
        {questions.map((question, number) => {
          if (!shown(question)) return null
          const index = question.answers.findIndex((answer) => answer.id === answers[question.id])
          const chosen = chosenOf(question)
          if (!chosen) return null
          const evidence = chosen.evidence ?? {}
          const moved = parties.filter((item) => (chosen.effects[item.id] ?? 0) !== 0)
            .sort((a, b) => Number(b.id === byParty) - Number(a.id === byParty))
          return (
            <li key={question.id}>
              <details>
                {/* Its number on a line of its own, the question and the answer chosen, then
                    a key to open it, on its own line too. */}
                {/* Only the key opens it (the text can be read and selected); the keyboard
                    still opens it from the summary (a key press's click has no detail). */}
                <summary onClick={(event) => {
                  if (!event.detail) return
                  event.preventDefault()
                  if ((event.target as Element).closest('.quiz-review-open')) {
                    const details = event.currentTarget.parentElement as HTMLDetailsElement
                    details.open = !details.open
                  }
                }}>
                  <span className="quiz-review-number">{String(number + 1).padStart(2, '0')}</span>
                  <strong>{question.prompt}</strong>
                  <span className="quiz-review-answer"><b>{String.fromCharCode(65 + (index >= 0 ? index : question.answers.length))}</b> {chosen.label}</span>
                  {/* The key on a long light tray, edge to edge, centred on it. */}
                  <span className="quiz-review-tray" aria-hidden="true">
                    <span className="quiz-review-open"><svg viewBox="0 0 24 24"><path d="M5 12h14" /><path className="vertical" d="M12 5v14" /></svg></span>
                  </span>
                </summary>
                {moved.length === 0
                  ? <p className="quiz-review-none">Esta respuesta no te acerca ni te aleja de ningún partido.</p>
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
                            <b className={effect > 0 ? 'up' : 'down'}>{EFFECT_WORDS[effect] ?? effect}</b>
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
      {/* With the note, on ordenador (landing.css): the coffee, up here by the search, not
          at the very end of the page (there on the other screens, Quiz.tsx). */}
      <div className="quiz-review-aside">
        <a className="coffee-key quiz-review-aside-coffee" href={KOFI.url} target="_blank" rel="noopener noreferrer"><CoffeeIcon className="coffee-key-icon" />Invítanos a un café</a>
        <p className="quiz-review-note">«Estimada»: ninguna fuente lo dice de forma explícita; es una deducción a partir de lo que el partido sí ha votado o escrito. Los partidos que no aparecen no tienen una posición que encaje o choque con esa respuesta.</p>
      </div>
      {children}
    </section>
  )
}, (before, after) => before.questions === after.questions && before.answers === after.answers
  && before.parties === after.parties && before.sources === after.sources)
