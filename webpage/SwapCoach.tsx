import { useEffect, useLayoutEffect, useState } from 'react'
import { CoachNote, type Box } from './ReviewCoach'

// The first time «Otra pregunta» can be used, once the first question is behind (there the
// + has its own note), a note like the review's (ReviewCoach.tsx): the screen dimmed around
// the key, a moment after the question comes in. Tapping the key does its job; tapping
// anywhere else only ends the note.
const NOTE = 'Si esta pregunta no te convence, cámbiala por otra del mismo tema'
const SHOW_AFTER_MS = 500

// Once seen, not again: only "seen", like the review's notes; it never leaves the device.
const SEEN = 'swap-coach-seen'
const seenBefore = () => {
  try { return localStorage.getItem(SEEN) === '1' } catch { return false }
}

export function SwapCoach({ ready }: { ready: boolean }) {
  const [on, setOn] = useState(false)
  const [box, setBox] = useState<Box | null>(null)
  const key = () => document.querySelector<HTMLElement>('.quiz-swap')

  useEffect(() => {
    if (!ready || seenBefore()) return
    const wait = setTimeout(() => {
      try { localStorage.setItem(SEEN, '1') } catch { /* Storage may be disabled. */ }
      setOn(true)
    }, SHOW_AFTER_MS)
    return () => clearTimeout(wait)
  }, [ready])

  // The hole stays on its key (a resize moves it).
  useLayoutEffect(() => {
    if (!on) return
    let frame = 0
    const follow = () => {
      const rect = key()?.getBoundingClientRect()
      if (!rect) return setOn(false)
      const next = { left: rect.left - 8, top: rect.top - 8, width: rect.width + 16, height: rect.height + 14 }
      setBox((last) => (last && last.left === next.left && last.top === next.top && last.width === next.width ? last : next))
      frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [on])

  // While it is up nothing scrolls, and a tap ends it: on the key the key still does its job.
  useEffect(() => {
    if (!on) return
    const hold = (event: Event) => event.preventDefault()
    const tap = (event: MouseEvent) => {
      if (!key()?.contains(event.target as Node)) {
        event.preventDefault()
        event.stopPropagation()
      }
      setOn(false)
    }
    addEventListener('wheel', hold, { passive: false })
    addEventListener('touchmove', hold, { passive: false })
    document.addEventListener('click', tap, true)
    return () => {
      removeEventListener('wheel', hold)
      removeEventListener('touchmove', hold)
      document.removeEventListener('click', tap, true)
    }
  }, [on])

  return on && box ? <CoachNote box={box} text={NOTE} /> : null
}
