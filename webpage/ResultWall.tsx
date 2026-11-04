import { useLayoutEffect, useRef, useState } from 'react'

// The result is uncovered by a wall of squares in the parties' colours that crumbles
// away, corner to corner. Coming from the end screen it first grows out of the present:
// every square of the wall starts on one of the present's squares (`from`, the one in
// the same place of the present as it is of the wall), and they burst out from the middle to their places, the page hidden behind
// them; then the wall crumbles. Then it is gone from the page. Nothing with reduced motion.
export type GiftSquare = { x: number, y: number, size: number, color: string }
export const GIFT_OPEN_MS = 220
// With no result inside, how long the present takes to lose its colours and fall (test.css,
// `.gather[data-empty]`).
export const GIFT_EMPTY_MS = 950
// How much the present's squares swell as it opens: `.gather[data-opening] i::before` in landing.css.
export const GIFT_SWELL = 1.18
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
export function ResultWall({ colors, from }: { colors: string[], from: GiftSquare[] | null }) {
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
