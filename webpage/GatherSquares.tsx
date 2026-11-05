import { useEffect, useMemo, useState, type CSSProperties } from 'react'

// The answers just given, gathered: one rounded square per answer, already at its full
// size, flies in from off the screen and lands in its place in one tidy block; landed,
// each trembles and a bow drops on top: the answers, wrapped as a present, the result
// inside; then a slow wave runs over it while it waits. The colours are the parties',
// shuffled: the order is not the result yet, which only shows on the next screen.
// Positions are computed here; the moves are CSS transitions (landing.css).
// The squares set off one after another over this long, however many they are.
const STAGGER_MS = 250
// Their trip (landing.css).
const TRIP_MS = 550

// `colors`: one per square, chosen once by the caller, so the present looks the same each
// time. `settled`: already seen, it shows wrapped at once, only the wave running.
// `opening`: Ver mi resultado pressed, the bow flies off and the squares swell, about to
// burst into the result's wall (Quiz.tsx).
// `empty`: no result inside: opening, they go grey one after another and fall instead.
// `onOpen`: a click on the present opens it too, as «Ver mi resultado» (that key stays the
// way for the keyboard and screen readers: the present is not announced).
export function GatherSquares({ colors, settled, opening = false, empty = false, onOpen }: { colors: string[], settled: boolean, opening?: boolean, empty?: boolean, onOpen?: () => void }) {
  const count = colors.length
  // Away (off the screen), flying in, landed ('swollen': the bow and the trembling).
  const [phase, setPhase] = useState<'scattered' | 'gathered' | 'swollen'>(() =>
    settled || (typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'swollen' : 'scattered')

  const { squares, height, size, width, bow } = useMemo(() => {
    // A box: a full rectangle, as square as one gets (20 is 5 × 4, 50 is 10 × 5, not 8 × 7
    // with the last row short). A count with none (a prime) keeps the squarest block, its
    // last row centred under the others.
    const squarest = Math.ceil(Math.sqrt(count))
    const cols = Array.from({ length: squarest + 1 }, (_, more) => squarest + more)
      .find((each) => count % each === 0 && each <= 2 * Math.sqrt(count)) ?? squarest
    const rows = Math.ceil(count / cols)
    // A good part of the middle of the screen without filling it: up to 210px wide, 55 %
    // of the width, or a fifth of the height (shorter phones, a smaller present), airy:
    // the gap is 45 % of a square. A block of more than 5 × 4 gets more room in step, so
    // its squares stay the 20-question present's size where the screen allows.
    // --gather-k (landing.css) makes all of it larger where there is room (ordenador).
    const k = typeof window === 'undefined' ? 1 : parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gather-k')) || 1
    const [wider, taller] = [Math.max(1, cols / 5), Math.max(1, rows / 4)]
    const room = typeof window === 'undefined' ? 210 : Math.min(210 * k * wider, innerWidth * 0.55, (innerHeight * 0.2 * k * taller * cols) / rows)
    // Never bigger than the 20-question present's squares: a short test, a small present.
    const size = Math.min(34 * k, Math.floor(room / (cols + (cols - 1) * 0.45)))
    const gap = Math.round(size * 0.45)
    const width = cols * (size + gap) - gap
    const height = rows * (size + gap) - gap
    // The bow sized as on a block five squares wide at most: a wide present, the same bow.
    const bow = Math.min(width, 5 * (size + gap) - gap)
    const last = count - (rows - 1) * cols
    const squares = Array.from({ length: count }, (_, index) => {
      const [col, row] = [index % cols, Math.floor(index / cols)]
      return {
        color: colors[index],
        x: col * (size + gap) - width / 2 + (row === rows - 1 ? ((cols - last) * (size + gap)) / 2 : 0),
        y: row * (size + gap),
        // Off the screen, in any direction, a little turned.
        ...(() => {
          const angle = Math.random() * 2 * Math.PI
          const away = typeof window === 'undefined' ? 600 : Math.hypot(innerWidth, innerHeight) * 0.65
          return { sx: Math.cos(angle) * away, sy: height / 2 + Math.sin(angle) * away }
        })(),
        turn: (Math.random() - 0.5) * 240,
        // The way it turns if it falls (`empty`).
        spin: (Math.random() - 0.5) * 90,
        delay: Math.round((index / count) * STAGGER_MS),
        // The wave's timing: along the diagonal.
        wave: (col + row) * 90,
        // Each trembles on its own, a little out of step with the others.
        jitter: Math.round(Math.random() * 90),
        flip: Math.random() < 0.5 ? 'normal' : 'reverse',
      }
    })
    return { squares, height, size, width, bow }
  }, [count, colors])

  // They set off once the screen, with them off it, has really been drawn (two frames),
  // not after a fixed wait: on a slow device the first frame can take long, and a fixed
  // wait would start the flight before it, its first steps lost (a jolt as it loads).
  useEffect(() => {
    if (phase !== 'scattered') return
    let second = 0
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setPhase('gathered')) })
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second) }
  }, [phase])
  // Before the last one has quite landed (its trip eases out a long way): the bow and the
  // trembling take over without a still moment between them.
  useEffect(() => {
    if (phase !== 'gathered') return
    const timer = setTimeout(() => setPhase('swollen'), STAGGER_MS + TRIP_MS * 0.7)
    return () => clearTimeout(timer)
  }, [phase])

  return (
    <div className="gather" data-phase={phase} data-settled={settled || undefined} data-opening={opening || undefined} data-empty={(opening && empty) || undefined} data-openable={onOpen ? '' : undefined} onClick={opening ? undefined : onOpen} style={{ '--h': `${height}px`, '--s': `${size}px`, '--w': `${width}px`, '--b': `${bow}px` } as CSSProperties} aria-hidden="true">
      {squares.map((square, index) => (
        <i
          key={index}
          style={{
            '--c': square.color,
            '--x': `${phase === 'scattered' ? square.sx : square.x}px`,
            '--y': `${phase === 'scattered' ? square.sy : square.y}px`,
            '--turn': `${phase === 'scattered' ? square.turn : 0}deg`,
            '--delay': `${phase === 'swollen' ? 0 : square.delay}ms`,
            '--order': `${STAGGER_MS - square.delay}ms`, // falling, the bottom ones first: none passes through another
            '--spin': `${square.spin}deg`,
            '--wave': `${square.wave}ms`,
            '--jitter': `${square.jitter}ms`,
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
