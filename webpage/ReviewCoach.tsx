import { useEffect, useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react'
import { createPortal } from 'react-dom'

// The first time the review comes into view, two notes, one after the other, each with
// the rest of the screen dimmed around the key it is about: the question's big key
// (open it), then a party's small key (see where it comes from). Tapping the key moves
// on; tapping anywhere else ends it. Drawn on the page's root (not inside the review:
// its clip-path would cut it).
const NOTES = [
  'Toca + para ver qué sumó tu respuesta a cada partido',
  'Y aquí, para ver de dónde sale: la votación o el programa, con la cita original',
]

export type Box = { left: number, top: number, width: number, height: number }

// Once seen, not again: a mark in the browser's own storage (like the theme), only "seen",
// nothing about the answers or the result; it never leaves the device (Pages.tsx, the
// cookies and privacy pages, say so).
const SEEN = 'coach-seen'
const seenBefore = () => {
  try { return localStorage.getItem(SEEN) === '1' } catch { return false }
}

export function ReviewCoach({ list }: { list: RefObject<HTMLOListElement | null> }) {
  // 0 waiting to be seen, 1 and 2 the notes, 3 done.
  const [step, setStep] = useState(0)
  const [box, setBox] = useState<Box | null>(null)

  // The key each note is about: the first question's, then the first party's (its key is
  // drawn at the right end of its row, landing.css).
  const target = (at: number) => {
    const first = list.current?.querySelector<HTMLElement>(':scope > li')
    if (at === 1) return first?.querySelector<HTMLElement>('.quiz-review-open') ?? null
    return first?.querySelector<HTMLElement>('details[open] > .quiz-review-parties > li > details > summary') ?? null
  }

  useEffect(() => {
    if (step === 0 && seenBefore()) return setStep(3)
    if (step === 1) try { localStorage.setItem(SEEN, '1') } catch { /* Storage may be disabled. */ }
    const key = target(1)
    if (step !== 0 || !key) return
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setStep(1)
        seen.disconnect()
      }
    }, { threshold: 1, rootMargin: '0px 0px -20% 0px' })
    seen.observe(key)
    return () => seen.disconnect()
  })

  // The hole follows its key as the page or the list scrolls.
  useLayoutEffect(() => {
    if (step !== 1 && step !== 2) return
    let frame = 0
    const follow = () => {
      const element = target(step)
      if (!element) return step === 2 ? setStep(3) : undefined
      const rect = element.getBoundingClientRect()
      const next = step === 1
        ? { left: rect.left - 8, top: rect.top - 8, width: rect.width + 16, height: rect.height + 14 }
        : { left: rect.right - 40, top: rect.top + rect.height / 2 - 22, width: 46, height: 42 }
      // Out of sight (scrolled out of the list's box or off the screen): no hole, no note,
      // until it is back.
      const shown = list.current?.getBoundingClientRect()
      const visible = shown && next.top >= Math.max(shown.top, 0) - 4 && next.top + next.height <= Math.min(shown.bottom, innerHeight) + 4
      setBox((last) => (!visible ? null
        : last && last.left === next.left && last.top === next.top && last.width === next.width ? last : next))
      frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  // While a note is up nothing scrolls (the page, the list): the hole stays on its key.
  // Wheels and fingers are held too (overflow alone does not stop every phone).
  useEffect(() => {
    if (step !== 1 && step !== 2) return
    const page = document.documentElement
    const box = list.current
    const hold = (event: Event) => event.preventDefault()
    page.style.overflow = 'hidden'
    if (box) box.style.overflow = 'hidden'
    addEventListener('wheel', hold, { passive: false })
    addEventListener('touchmove', hold, { passive: false })
    return () => {
      page.style.overflow = ''
      if (box) box.style.overflow = ''
      removeEventListener('wheel', hold)
      removeEventListener('touchmove', hold)
    }
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  // Taps: on the key, it does its job and the next note comes; elsewhere, the notes go.
  useEffect(() => {
    if (step !== 1 && step !== 2) return
    const tap = (event: MouseEvent) => {
      const element = target(step)
      if (element?.contains(event.target as Node)) {
        setTimeout(() => setStep(step + 1), 60)
        return
      }
      event.preventDefault()
      event.stopPropagation()
      setStep(3)
    }
    document.addEventListener('click', tap, true)
    return () => document.removeEventListener('click', tap, true)
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  if ((step !== 1 && step !== 2) || !box) return null
  return <CoachNote key={step} box={box} text={NOTES[step - 1]} />
}

// What a first-time note looks like: the screen dimmed but for its key, the note centred
// under (or over) the key, kept on the screen, its arrow on the key.
export function CoachNote({ box, text }: { box: Box, text: string }) {
  const root = typeof document === 'undefined' ? null : document.querySelector('.quiz-page')
  if (!root) return null
  const below = box.top + box.height + 120 < innerHeight
  const width = Math.min(300, innerWidth * 0.86)
  const centre = box.left + box.width / 2
  const left = Math.min(Math.max(centre - width / 2, 16), innerWidth - 16 - width)
  return createPortal(
    <div className="coach" aria-live="polite">
      <span className="coach-spot" style={{ left: box.left, top: box.top, width: box.width, height: box.height }} />
      <p
        className="coach-note"
        data-above={below ? undefined : ''}
        style={{
          left, width,
          top: below ? box.top + box.height + 14 : undefined,
          bottom: below ? undefined : innerHeight - box.top + 14,
          '--arrow': `${centre - left}px`,
        } as CSSProperties}
      >
        {text}
      </p>
    </div>,
    root,
  )
}
