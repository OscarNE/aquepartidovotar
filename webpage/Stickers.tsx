import { useEffect, useRef } from 'react'
import { CUBE_PARTIES } from './Cube'

// Each test's row of the parties' stickers, beside its number. This is where the
// stickers end up (and all there is without JavaScript or with reduced motion).
// Each test's row in its own order: the second interleaves the two halves of the first
// (and so on), so the rows differ but similar colours still never touch.
const rowOrder = (test: number) => {
  let order = CUBE_PARTIES.map((_, i) => i)
  const half = order.length / 2 // six sides: two halves of three
  for (let n = 0; n < test; n++) order = order.map((_, i) => (i % 2 ? order[(i - 1) / 2] : order[half + i / 2]))
  return order
}

export function StickerSlots({ test }: { test: number }) {
  return (
    <div className="sticker-slots" aria-hidden="true">
      {rowOrder(test).map((i) => <i key={i} style={{ background: CUBE_PARTIES[i].color }} />)}
    </div>
  )
}

// How far up the screen the top of the tests must come for each step.
const SHOW_AT = 0.5 // the tests show up, folded
const SET_OFF_AT = 0.45 // their stickers set off from the cloud
const HURRY_AT = 0.1 // scrolled on this far before they are done: no waiting, all at once
const FLIGHT_MS = 800 // each sticker's flight home, at its own steady pace
const STAGGER_MS = 70 // between one sticker setting off and the next
const SETTLE_MS = 150 // after the last sticker lands, the rows are done
const UNFOLD_MS = 800 // how long unfolding takes (CSS transitions, .7s)
const DRIFT = 8 // how far a floating sticker wanders, in px
const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)

type Spot = { x: number; y: number; tilt: number; phase: number; speed: number }
const randomSpot = (): Spot => ({
  x: Math.random(), y: Math.random(), tilt: (Math.random() - 0.5) * 90,
  phase: Math.random() * Math.PI * 2, speed: 1.2 + Math.random() * 0.8,
})

// The room under the statement where the stickers of every test float about, mixed up,
// fading in after the statement (which this also fades in as it comes on screen),
// with one more of each colour that stays there for good, so the room never empties.
// As the tests scroll in they show up folded (title only); then their stickers fly home
// to their rows, one after another, at a fixed pace that no longer depends on the
// scroll, while the tests unfold. Always the whole set of colours, in every
// row and in the cloud.
export function StickerCloud() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const cloud = ref.current
    const section = cloud?.closest('section')
    if (!cloud || !section || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rows = [...section.querySelectorAll<HTMLElement>('.sticker-slots')]
    const stickers = rows.flatMap((row) => [...row.children] as HTMLElement[])
    const extras = [...cloud.children] as HTMLElement[]
    const spots = new Map([...stickers, ...extras].map((el) => [el, randomSpot()]))
    section.dataset.sorting = '' // makes room for the cloud and folds the tests (CSS)

    const list = section.querySelector<HTMLElement>('.test-source-list')!
    let setOff: number | null = null // when the stickers left the cloud
    // Within a row, the stickers leave in a mixed-up order: their turn to go.
    const turn = new Map<HTMLElement, number>()
    for (const row of rows) {
      const shuffled = ([...row.children] as HTMLElement[]).map((el) => ({ el, key: Math.random() }))
      shuffled.sort((a, b) => a.key - b.key).forEach(({ el }, n) => turn.set(el, n))
    }

    // Folded, the tests keep the room they will need unfolded, so the page goes on and
    // you can keep scrolling while the stickers sort themselves out. Measured unfolded,
    // without transitions, and kept until the unfolding is over: dropped at once, the
    // page would shrink for a moment and pull the scroll up.
    let release = 0
    const reserve = () => {
      if (list.hasAttribute('data-open')) return
      list.style.minHeight = ''
      list.setAttribute('data-measuring', '')
      list.setAttribute('data-open', '')
      const height = list.offsetHeight
      list.removeAttribute('data-open')
      void list.offsetHeight // settle the folded state before transitions come back
      list.removeAttribute('data-measuring')
      list.style.minHeight = `${height}px`
    }
    const open = () => {
      if (list.hasAttribute('data-open')) return
      list.setAttribute('data-open', '')
      release = window.setTimeout(() => { list.style.minHeight = '' }, UNFOLD_MS)
    }
    reserve()
    addEventListener('resize', reserve)

    // Where each sticker sits in its row, and its size: fixed unless the window changes,
    // so measured once, not on every frame.
    let places = new Map<HTMLElement, { x: number; y: number; size: number }>()
    const measure = () => {
      places = new Map([...stickers, ...extras].map((el) => [el, { x: el.offsetLeft, y: el.offsetTop, size: el.offsetWidth }]))
    }
    measure()
    addEventListener('resize', measure)

    let frame = 0
    let landed = false
    const render = (now: number) => {
      frame = requestAnimationFrame(render)
      const t = now / 1000

      // Read everything first, then write: reading layout after a write would make the
      // browser lay out the page again for every sticker, and stutter the scroll.
      const box = cloud.getBoundingClientRect()
      const rowBoxes = new Map(rows.map((row) => [row, row.getBoundingClientRect()]))
      const top = list.getBoundingClientRect().top
      // The tests may never get far up the screen: reaching the bottom counts too.
      const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2
      const cloudShown = cloud.hasAttribute('data-shown')

      const reached = (at: number) => top < at * innerHeight || atBottom
      const sorting = FLIGHT_MS + (rows[0].children.length - 1) * STAGGER_MS + SETTLE_MS
      if (reached(SHOW_AT)) list.setAttribute('data-shown', '')
      if (setOff === null && reached(SET_OFF_AT)) setOff = now
      // Scrolling fast, the tests would unfold above you, cut off: skip ahead instead.
      if (top < HURRY_AT * innerHeight && (setOff === null || now - setOff < sorting)) setOff = now - sorting
      // The tests unfold as the stickers set off, while they find their places.
      if (setOff !== null) open()
      const allHome = setOff !== null && now - setOff >= sorting

      // Where a sticker floats in the cloud, relative to the cloud, and its tilt.
      const float = (el: HTMLElement) => {
        const s = spots.get(el)!
        const size = places.get(el)!.size
        // Kept clear of the frame, even at the far end of their drift.
        const inset = DRIFT * 2
        return {
          x: inset + s.x * (box.width - size - 2 * inset) + Math.sin(t * s.speed + s.phase) * DRIFT,
          y: inset + s.y * (box.height - size - 2 * inset) + Math.cos(t * s.speed * 1.3 + s.phase) * DRIFT,
          tilt: s.tilt + Math.sin(t * s.speed + s.phase) * 15,
        }
      }
      for (const el of extras) {
        const f = float(el)
        el.style.transform = `translate(${f.x}px, ${f.y}px) rotate(${f.tilt}deg)`
      }
      if (landed) return // the rows are done: only the cloud moves
      stickers.forEach((sticker) => {
        // The stickers still in the cloud show with it.
        sticker.style.opacity = setOff === null && !cloudShown ? '0' : ''
        const p = setOff === null ? 0 : ease(Math.min(Math.max((now - setOff - turn.get(sticker)! * STAGGER_MS) / FLIGHT_MS, 0), 1))
        if (p === 1) return void (sticker.style.transform = '')
        const row = rowBoxes.get(sticker.parentElement!)!
        const place = places.get(sticker)!
        const f = float(sticker)
        const k = 1 - p
        const x = (box.left + f.x - (row.left + place.x)) * k
        const y = (box.top + f.y - (row.top + place.y)) * k
        sticker.style.transform = `translate(${x}px, ${y}px) rotate(${f.tilt * k}deg)`
      })
      landed = allHome
    }

    // The statement and the cloud fade in as they come on screen, and stay.
    const reveal = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.setAttribute('data-shown', '')
        reveal.unobserve(entry.target)
      }
    }, { rootMargin: '0px 0px -15% 0px' })
    section.querySelectorAll('[data-reveal]').forEach((el) => reveal.observe(el))

    // Only animate while the section is on screen.
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      frame = entry.isIntersecting ? requestAnimationFrame(render) : 0
    })
    observer.observe(section)

    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('resize', measure)
      removeEventListener('resize', reserve)
      clearTimeout(release)
      list.style.minHeight = ''
      observer.disconnect()
      reveal.disconnect()
      section.querySelectorAll('[data-shown]').forEach((el) => el.removeAttribute('data-shown'))
      delete section.dataset.sorting
      stickers.forEach((sticker) => { sticker.style.transform = ''; sticker.style.opacity = '' })
      list.removeAttribute('data-open')
      list.removeAttribute('data-shown')
    }
  }, [])

  return (
    <div ref={ref} className="sticker-cloud" aria-hidden="true" data-reveal>
      {CUBE_PARTIES.map((party) => <i key={party.side} style={{ background: party.color }} />)}
    </div>
  )
}
