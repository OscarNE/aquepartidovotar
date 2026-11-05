import { useLayoutEffect, useRef } from 'react'
import { justifyWhereItReads } from './justify'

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

export function useContextSheet(open: boolean, onClosed: () => void) {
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
