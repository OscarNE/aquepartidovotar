import { useEffect, useMemo, useState, type CSSProperties } from 'react'

// The answers just given, gathered: one rounded square per answer. They come in small
// and scattered, a chaos, then gather, still small, into one tidy block; once together
// the whole block draws in a little, taking a run-up, swells to its size and trembles,
// and a bow drops on top: the answers, wrapped as a present, the result inside; and a slow wave runs over it while it
// waits. The colours are the parties', shuffled: the order is not the result yet, which
// only shows on the next screen. Positions are computed here; the moves are CSS
// transitions (landing.css).
// The squares come and go one after another over this long, however many they are.
const STAGGER_MS = 250
// Scattered, they keep drifting (landing.css) until they gather, no standing still.
const GATHER_AFTER_MS = 380
// Gathered (the last one arrives after the stagger and its .5s trip), the block draws
// in, then swells (and trembles, landing.css).
const SQUEEZE_AFTER_MS = 1150
const SWELL_AFTER_MS = 1270
// Small (scattered and gathered), the squares are this big.
const SMALL = 14

// `colors`: one per square, chosen once by the caller, so the present looks the same each
// time. `settled`: already seen, it shows wrapped at once, only the wave running.
export function GatherSquares({ colors, settled }: { colors: string[], settled: boolean }) {
  const count = colors.length
  const [phase, setPhase] = useState<'scattered' | 'gathered' | 'squeezed' | 'swollen'>(settled ? 'swollen' : 'scattered')

  const { squares, height, size, width } = useMemo(() => {
    // The block as square as it gets: 20 is 5 × 4, 50 is 8 × 7 with the last row short.
    const cols = Math.ceil(Math.sqrt(count))
    const rows = Math.ceil(count / cols)
    // A good part of the middle of the screen without filling it: up to 210px wide, 55 %
    // of the width, or a fifth of the height (shorter phones, a smaller present), airy:
    // the gap is 45 % of a square.
    const room = typeof window === 'undefined' ? 210 : Math.min(210, innerWidth * 0.55, (innerHeight * 0.2 * cols) / rows)
    const size = Math.floor(room / (cols + (cols - 1) * 0.45))
    const gap = Math.round(size * 0.45)
    const width = cols * (size + gap) - gap
    const height = rows * (size + gap) - gap
    const squares = Array.from({ length: count }, (_, index) => {
      const [col, row] = [index % cols, Math.floor(index / cols)]
      return {
        color: colors[index],
        x: col * (size + gap) - width / 2,
        y: row * (size + gap),
        sx: (Math.random() - 0.5) * 300,
        sy: Math.random() * (height + 60) - 40,
        turn: (Math.random() - 0.5) * 70,
        // Where it drifts in from, and how much it spins on the way.
        dx: (Math.random() - 0.5) * 90,
        dy: (Math.random() - 0.5) * 90,
        spin: (Math.random() - 0.5) * 180,
        delay: Math.round((index / count) * STAGGER_MS),
        // The wave's timing: along the diagonal.
        wave: (col + row) * 90,
        // Each trembles on its own, a little out of step with the others.
        jitter: Math.round(Math.random() * 90),
        flip: Math.random() < 0.5 ? 'normal' : 'reverse',
      }
    })
    return { squares, height, size, width }
  }, [count, colors])

  useEffect(() => {
    if (settled) return
    const timers = [
      setTimeout(() => setPhase('gathered'), GATHER_AFTER_MS),
      setTimeout(() => setPhase('squeezed'), SQUEEZE_AFTER_MS),
      setTimeout(() => setPhase('swollen'), SWELL_AFTER_MS),
    ]
    return () => timers.forEach(clearTimeout)
  }, [settled])
  const k = phase === 'swollen' ? 1 : (SMALL / size) * (phase === 'squeezed' ? 0.72 : 1)

  return (
    <div className="gather" data-phase={phase} data-settled={settled || undefined} style={{ '--h': `${height}px`, '--s': `${size}px`, '--w': `${width}px` } as CSSProperties} aria-hidden="true">
      {squares.map((square, index) => (
        <i
          key={index}
          style={{
            '--c': square.color,
            // Gathered small, the block's places scaled about its middle.
            '--x': `${phase === 'scattered' ? square.sx : square.x * k}px`,
            '--y': `${phase === 'scattered' ? square.sy : height / 2 + (square.y - height / 2) * k}px`,
            '--turn': `${phase === 'scattered' ? square.turn : 0}deg`,
            '--k': k,
            // Drawing in and swelling, all of them at once.
            '--delay': `${phase === 'squeezed' || phase === 'swollen' ? 0 : square.delay}ms`,
            '--wave': `${square.wave}ms`,
            '--jitter': `${square.jitter}ms`,
            '--dx': `${square.dx}px`,
            '--dy': `${square.dy}px`,
            '--spin': `${square.spin}deg`,
            '--flip': square.flip,
          } as CSSProperties}
        />
      ))}
      {/* The bow drawn twice: a little wider in ink under it, then in the page's colour,
          so only its outline shows, inside the loops too. */}
      <svg className="gather-bow" viewBox="0 0 64 40">
        {['gather-bow-edge', 'gather-bow-ribbon'].map((layer) => (
          <g key={layer} className={layer}>
            <path d="M32 22C22 6 6 4 8 16c2 10 16 8 24 6zM32 22c10-16 26-18 24-6-2 10-16 8-24 6z" />
            <path d="M29 25 21 38M35 25l8 13" />
            <rect x="26.5" y="16.5" width="11" height="11" rx="3.5" />
          </g>
        ))}
      </svg>
    </div>
  )
}
