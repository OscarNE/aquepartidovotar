import { useEffect, useRef } from 'react'

// One party per side of the solved cube. Similar colours sit on opposite sides
// so they never touch once the cube is solved. Same colours as public/data.
export const CUBE_PARTIES = [
  { side: 'ny', name: 'PP', color: '#1D84CE' },
  { side: 'pz', name: 'PSOE', color: '#E30613' },
  { side: 'px', name: 'Vox', color: '#63BE21' },
  { side: 'nz', name: 'Sumar', color: '#E51C55' },
  { side: 'nx', name: 'ERC', color: '#FFB232' },
  { side: 'py', name: 'Junts', color: '#00C3B2' },
] as const

type Side = (typeof CUBE_PARTIES)[number]['side']
type Matrix = number[]
type Move = { axis: number; layer: number; dir: number }
type QueuedMove = Move & { duration: number; delay?: number }
type Step = QueuedMove | { pause: number }
type Cubie = { el: HTMLDivElement; matrix: Matrix }
type Running =
  | { kind: 'pause'; start: number; duration: number }
  | (QueuedMove & { kind: 'move'; start: number; members: Cubie[] })

// CSS axes: x right, y down, z towards the viewer. Matrices are column-major,
// like matrix3d(); translations are in cubie units and scaled when rendered.
const FACES: { side: Side; transform: string; outward: (p: number[]) => boolean }[] = [
  { side: 'pz', transform: 'translateZ(calc(var(--s) / 2))', outward: (p) => p[2] === 1 },
  { side: 'nz', transform: 'rotateY(180deg) translateZ(calc(var(--s) / 2))', outward: (p) => p[2] === -1 },
  { side: 'px', transform: 'rotateY(90deg) translateZ(calc(var(--s) / 2))', outward: (p) => p[0] === 1 },
  { side: 'nx', transform: 'rotateY(-90deg) translateZ(calc(var(--s) / 2))', outward: (p) => p[0] === -1 },
  { side: 'ny', transform: 'rotateX(90deg) translateZ(calc(var(--s) / 2))', outward: (p) => p[1] === -1 },
  { side: 'py', transform: 'rotateX(-90deg) translateZ(calc(var(--s) / 2))', outward: (p) => p[1] === 1 },
]

const SCRAMBLE_LENGTH = 18

function multiply(a: Matrix, b: Matrix): Matrix {
  const out = new Array<number>(16).fill(0)
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]
  return out
}

function rotation(axis: number, degrees: number): Matrix {
  const t = (degrees * Math.PI) / 180
  const c = Math.cos(t)
  const s = Math.sin(t)
  if (axis === 0) return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]
  if (axis === 1) return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
}

function randomMoves(count: number): Move[] {
  const moves: Move[] = []
  while (moves.length < count) {
    const move = {
      axis: Math.floor(Math.random() * 3),
      layer: Math.random() < 0.5 ? -1 : 1,
      dir: Math.random() < 0.5 ? -1 : 1,
    }
    if (moves.length && moves[moves.length - 1].axis === move.axis) continue
    moves.push(move)
  }
  return moves
}

const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)
const inLayer = (cubie: Cubie, axis: number, layer: number) => Math.round(cubie.matrix[12 + axis]) === layer

function buildCubie(position: number[]) {
  const el = document.createElement('div')
  el.className = 'cubie'
  for (const face of FACES) {
    const f = document.createElement('div')
    f.className = 'face'
    f.style.transform = face.transform
    if (face.outward(position)) {
      const sticker = document.createElement('i')
      sticker.style.background = CUBE_PARTIES.find((party) => party.side === face.side)!.color
      f.append(sticker)
    }
    el.append(f)
  }
  return el
}

// A cube that arrives scrambled and solves itself, floating. Clicking it
// scrambles it again; dragging it turns it round (it spins on a moment once let go, then
// eases back to its pose), and a drag is not a click. With reduced motion it is shown
// still and solved.
export function Cube() {
  const sceneRef = useRef<HTMLButtonElement>(null)
  const cubeRef = useRef<HTMLDivElement>(null)
  const rescrambleRef = useRef<() => void>(() => {})
  // The last press dragged the cube round: its click does not count.
  const dragged = useRef(false)

  useEffect(() => {
    const scene = sceneRef.current
    const cubeEl = cubeRef.current
    if (!scene || !cubeEl) return

    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const cubies: Cubie[] = []
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++) {
          const el = buildCubie([x, y, z])
          cubeEl.append(el)
          cubies.push({ el, matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1] })
        }

    const render = (cubie: Cubie, matrix: Matrix, unit: number) => {
      const m = matrix.slice()
      m[12] *= unit
      m[13] *= unit
      m[14] *= unit
      cubie.el.style.transform = `matrix3d(${m.join(',')})`
    }

    const commit = (move: Move) => {
      const r = rotation(move.axis, move.dir * 90)
      for (const cubie of cubies)
        if (inLayer(cubie, move.axis, move.layer)) cubie.matrix = multiply(r, cubie.matrix).map(Math.round)
    }

    let queue: Step[] = []
    let current: Running | null = null
    let scramble: Move[] = []

    // Solving is undoing the scramble. Moves are slow at both ends and quick in
    // the middle, so the cube seems to hesitate, find the way and settle.
    const solve = (delay: number) => {
      const n = scramble.length
      const moves: QueuedMove[] = scramble
        .slice()
        .reverse()
        .map((m, i) => ({ ...m, dir: -m.dir, duration: 150 + 330 * (1 - Math.sin((Math.PI * i) / (n - 1))) }))
      moves[0].delay = delay
      queue = moves
      scramble = []
    }

    rescrambleRef.current = () => {
      if (current || queue.length || reduceMotion) return
      scramble = randomMoves(SCRAMBLE_LENGTH)
      queue = [...scramble.map((m) => ({ ...m, duration: 90 })), { pause: 700 }]
    }

    if (!reduceMotion) {
      scramble = randomMoves(SCRAMBLE_LENGTH)
      for (const move of scramble) commit(move)
      solve(900)
    }

    // Turned by the pointer, and how fast (degrees, per second).
    let [turnX, turnY, speedX, speedY] = [0, 0, 0, 0]
    let drag: { x: number, y: number, at: number } | null = null
    const down = (event: PointerEvent) => {
      if (reduceMotion) return
      drag = { x: event.clientX, y: event.clientY, at: event.timeStamp }
      dragged.current = false
    }
    const move = (event: PointerEvent) => {
      if (!drag) return
      const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y]
      if (!dragged.current && Math.hypot(dx, dy) > 4) { dragged.current = true; scene.setPointerCapture(event.pointerId) }
      if (!dragged.current) return
      const dt = Math.max(1, event.timeStamp - drag.at)
      turnY += dx * 0.5
      turnX -= dy * 0.5
      ;[speedY, speedX] = [(dx * 500) / dt, (-dy * 500) / dt]
      drag = { x: event.clientX, y: event.clientY, at: event.timeStamp }
    }
    const up = () => { drag = null }
    scene.addEventListener('pointerdown', down)
    scene.addEventListener('pointermove', move)
    scene.addEventListener('pointerup', up)
    scene.addEventListener('pointercancel', up)

    let frameId = 0
    let last = 0
    const frame = (now: number) => {
      const t = now / 1000
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      const float = reduceMotion ? 0 : 1
      // Let go: its spin dies down, then it eases back to its pose (the shorter way round).
      if (!drag) {
        const keep = Math.exp(-dt * 3)
        ;[speedX, speedY] = [speedX * keep, speedY * keep]
        turnX += speedX * dt
        turnY += speedY * dt
        const home = Math.exp(-dt * 1.2 * Math.max(0, 1 - Math.hypot(speedX, speedY) / 60))
        turnY = (((turnY % 360) + 540) % 360) - 180
        turnX = (((turnX % 360) + 540) % 360) - 180
        ;[turnX, turnY] = [turnX * home, turnY * home]
      }
      // The scene is 5 × --s wide; --s itself may be a min() the browser never resolves to px.
      const unit = scene.clientWidth / 5
      // The camera tilt is outermost, so the cube bobs vertically in the world.
      cubeEl.style.transform =
        `rotateX(${-28 + turnX + float * Math.sin(t * 0.5) * 4}deg) ` +
        `translateY(${float * Math.sin(t * 0.9) * 10}px) ` + // bobs around its rest position, not above it
        `rotateY(${-38 + turnY + float * Math.sin(t * 0.3) * 14}deg)`

      if (!current && queue.length) {
        const next = queue.shift()!
        if ('pause' in next) current = { kind: 'pause', start: now, duration: next.pause }
        else
          current = {
            ...next,
            kind: 'move',
            start: now + (next.delay ?? 0),
            members: cubies.filter((c) => inLayer(c, next.axis, next.layer)),
          }
      }

      let moving: Cubie[] = []
      if (current) {
        const p = Math.min(Math.max((now - current.start) / current.duration, 0), 1)
        if (current.kind === 'pause') {
          if (p === 1) {
            current = null
            solve(0)
          }
        } else {
          moving = current.members
          const r = rotation(current.axis, current.dir * 90 * ease(p))
          for (const cubie of moving) render(cubie, multiply(r, cubie.matrix), unit)
          if (p === 1) {
            commit(current)
            current = null
            moving = []
          }
        }
      }

      for (const cubie of cubies) if (!moving.includes(cubie)) render(cubie, cubie.matrix, unit)
      frameId = requestAnimationFrame(frame)
    }
    frameId = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(frameId)
      scene.removeEventListener('pointerdown', down)
      scene.removeEventListener('pointermove', move)
      scene.removeEventListener('pointerup', up)
      scene.removeEventListener('pointercancel', up)
      cubeEl.replaceChildren()
    }
  }, [])

  return (
    <figure className="cube-figure">
      <button
        ref={sceneRef}
        className="cube-scene"
        type="button"
        aria-label="Desordenar el cubo"
        onClick={() => { if (!dragged.current) rescrambleRef.current() }}
      >
        <div ref={cubeRef} className="cube" />
      </button>

    </figure>
  )
}
