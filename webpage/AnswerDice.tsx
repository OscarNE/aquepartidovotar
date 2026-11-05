import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'

// Your answers as dice: one cube per answer, like the landing cube's pieces, its tiles in
// the colour of the party it added most to; they are thrown into the room, tumbling as they fall,
// and each comes to rest somewhere on the floor clear of the others, turned any way
// round, a small bounce as it lands. Once in view, once; a click throws them again,
// elsewhere. Only where landing.css shows it (ordenador).

const FALL_MS = 1400
// A side's tile, inset on it as the landing cube's (.face's padding and radius).
const TILE: CSSProperties = { inset: '12%', borderRadius: '11%' }
// Over this long they set off: the front ones first, then on to the back, each falling
// over the empty floor behind it, never past one already down (seen from the front and
// above, a die falls past the ones further back).
const THROW_MS = 700
// The floor as landing.css turns it (.dice-floor: rotateX(-36deg) rotateY(-28deg)): its
// depth seen at sin 36° of a step across; its turn about the upright.
const SEEN_DEPTH = Math.sin((36 * Math.PI) / 180)
const [TURN_COS, TURN_SIN] = [Math.cos((28 * Math.PI) / 180), Math.sin((28 * Math.PI) / 180)]
// The floor, in dice: about as wide as deep, for 20 (turned and seen aslant, it fills
// a wide, low room); larger for more, as much more room
// as there are more dice (the dice as much smaller).
const floorFor = (count: number) => {
  const grow = count <= 20 ? 1 : Math.sqrt(count / 20) * 1.15
  return { wide: Math.round(11 * grow), deep: Math.round(10 * grow) }
}

export type Point = [number, number, number]
const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: Point): Point => { const length = Math.hypot(...a); return [a[0] / length, a[1] / length, a[2] / length] }

// The light, from above, a little to the left and in front (CSS axes: y down, z out).
const LIGHT = unit([-0.5, -1, 0.6])

// A flat polygon of the die as an element: a box placed in 3D by matrix3d (its x along
// the first edge, its z the outward normal), the polygon cut out of it by clip-path (but rectangles), and
// its shade by the light: lighter facing it, darker away (mixed: a filter would take the
// element out of the 3D scene).
export function polygon(points: Point[], outward: Point, tile = false) {
  if (dot(cross(sub(points[1], points[0]), sub(points[2], points[0])), outward) < 0) points = [...points].reverse()
  const normal = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])))
  const across = unit(sub(points[1], points[0]))
  const down = cross(normal, across)
  // Each corner pushed out from the middle by a little over half a pixel: the parts
  // overlap, and their anti-aliased edges draw no hairline of the background between.
  const flat = points.map((point) => [dot(sub(point, points[0]), across), dot(sub(point, points[0]), down)])
  const [midX, midY] = [flat.reduce((sum, each) => sum + each[0], 0) / flat.length, flat.reduce((sum, each) => sum + each[1], 0) / flat.length]
  for (const each of flat) {
    const away = Math.hypot(each[0] - midX, each[1] - midY) || 1
    each[0] += ((each[0] - midX) / away) * 0.7
    each[1] += ((each[1] - midY) / away) * 0.7
  }
  const [left, top] = [Math.min(...flat.map((each) => each[0])), Math.min(...flat.map((each) => each[1]))]
  const origin = points[0].map((value, axis) => value + left * across[axis] + top * down[axis])
  const light = dot(normal, LIGHT)
  const shade = (lift: number) => {
    const value = light + lift
    return value > 0 ? `color-mix(in srgb, var(--c) ${Math.round(100 - Math.min(1, value) * 22)}%, #fff)` : `color-mix(in srgb, var(--c) ${Math.round(100 + value * 40)}%, #000)`
  }
  return {
    tile,
    style: {
      transform: `matrix3d(${[...across, 0, ...down, 0, ...normal, 0, ...origin, 1].map((value) => Math.round(value * 1000) / 1000).join(',')})`,
      width: Math.max(...flat.map((each) => each[0])) - left,
      height: Math.max(...flat.map((each) => each[1])) - top,
      // A rectangle (sides, bevels) fills its box: only the corners' triangles are cut out.
      clipPath: points.length === 4 ? undefined : `polygon(${flat.map(([x, y]) => `${(x - left).toFixed(2)}px ${(y - top).toFixed(2)}px`).join(',')})`,
      background: shade(0),
      // A side's rounded tile: a touch lighter than the side.
      '--tile': shade(0.35),
    } as CSSProperties,
  }
}

// A die like the landing cube's pieces (Cube.tsx): six flat sides in the page's colour
// (--cube-body), each with a rounded tile in the die's one colour inset on it, no light.
export function tiledCube(size: number) {
  const half = size / 2
  const parts = []
  for (const axis of [0, 1, 2])
    for (const sign of [-1, 1]) {
      const corner = (a: number, b: number): Point => {
        const point: Point = [0, 0, 0]
        point[axis] = sign * half
        const [first, second] = [0, 1, 2].filter((each) => each !== axis)
        point[first] = a
        point[second] = b
        return point
      }
      const outward: Point = [0, 0, 0]
      outward[axis] = sign
      const part = polygon([corner(-half, -half), corner(half, -half), corner(half, half), corner(-half, half)], outward, true)
      parts.push({ ...part, style: { ...part.style, background: 'var(--cube-body)', '--tile': 'var(--c)' } as CSSProperties })
    }
  return parts
}

// A die of side `size` with rounded edges: its six sides a little smaller (each with a
// rounded tile), a bevel along each of its twelve edges and a triangle at each of its
// eight corners closing it, all of it solid (no gap to see through). `bevel`: how far in from each edge, of the side.
export function bevelledCube(size: number, bevel = 0.16) {
  const half = size / 2
  const inner = half - size * bevel
  const at = (axis: number, value: number, rest: [number, number]): Point => {
    const point: Point = [0, 0, 0]
    point[axis] = value
    const others = [0, 1, 2].filter((each) => each !== axis)
    point[others[0]] = rest[0]
    point[others[1]] = rest[1]
    return point
  }
  const along = (axis: number, sign: number): Point => { const point: Point = [0, 0, 0]; point[axis] = sign; return point }
  const parts = []
  for (const axis of [0, 1, 2])
    for (const sign of [-1, 1])
      parts.push(polygon([at(axis, sign * half, [-inner, -inner]), at(axis, sign * half, [inner, -inner]), at(axis, sign * half, [inner, inner]), at(axis, sign * half, [-inner, inner])], along(axis, sign), true))
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]])
    for (const sa of [-1, 1])
      for (const sb of [-1, 1]) {
        const c = 3 - a - b
        const point = (va: number, vb: number, vc: number): Point => { const p: Point = [0, 0, 0]; p[a] = va; p[b] = vb; p[c] = vc; return p }
        parts.push(polygon([point(sa * half, sb * inner, -inner), point(sa * half, sb * inner, inner), point(sa * inner, sb * half, inner), point(sa * inner, sb * half, -inner)], unit([...[0, 1, 2].map((each) => (each === a ? sa : each === b ? sb : 0))] as Point)))
      }
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1])
        parts.push(polygon([[sx * half, sy * inner, sz * inner], [sx * inner, sy * half, sz * inner], [sx * inner, sy * inner, sz * half]], unit([sx, sy, sz])))
  return parts
}

// Where each die rests: anywhere on the floor, well apart from the others: as far as
// leaves room for all of them on it (dropped at random, discs cover little more than half
// a floor before there is no room left), never under a die and a half (a die turned
// takes 1.42 across). The first spot of many tried that far from all; failing that, the
// one of them furthest from its nearest. Apart as seen, too: the floor is seen from above
// aslant, its depth foreshortened (SEEN_DEPTH), so a die in front of another covers it
// unless they are further apart front to back than side by side. Turned any way round
// about the upright. And how it tumbles on its way: whole turns about the other two axes.
function throwDice(count: number) {
  const { wide: FLOOR_W, deep: FLOOR_D } = floorFor(count)
  const spots: { x: number, z: number }[] = []
  // Seen, the floor's room, and how far apart it lets the dice be (a die seen is 1.3
  // across, its top showing); on the floor, a die and a half at least.
  const floor = (FLOOR_W - 1) * (FLOOR_D - 1) * SEEN_DEPTH
  const apart = Math.min(1.7, Math.sqrt((floor * 0.45) / (count * Math.PI / 4)))
  // How clear a spot is: as seen (front to back counting more), and on the floor, where
  // a die and a half apart is as clear as `apart` seen (turned dice never touch).
  const nearest = (spot: { x: number, z: number }) => Math.min(Infinity, ...spots.map((other) => {
    const [dx, dz] = [other.x - spot.x, other.z - spot.z]
    // Seen: the floor turned about the upright, then its depth foreshortened.
    const [across, back] = [dx * TURN_COS - dz * TURN_SIN, dx * TURN_SIN + dz * TURN_COS]
    return Math.min(Math.hypot(across, back * SEEN_DEPTH), (Math.hypot(dx, dz) * apart) / 1.5)
  }))
  const dice = Array.from({ length: count }, () => {
    let spot = { x: 0, z: 0 }
    let room = -1
    for (let attempt = 0; attempt < 400; attempt++) {
      const tried = { x: Math.random() * (FLOOR_W - 1), z: Math.random() * (FLOOR_D - 1) }
      const free = nearest(tried)
      if (free > room) [spot, room] = [tried, free]
      if (room > apart) break
    }
    spots.push(spot)
    const turns = () => (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.floor(Math.random() * 2) * 0.5) * 360
    return {
      ...spot,
      yaw: Math.round(Math.random() * 360),
      tumbleX: turns(),
      tumbleZ: turns(),
    }
  })
  // Front (z towards the viewer) first, a little jitter.
  const order = dice.map((die, index) => ({ z: die.z, index })).sort((a, b) => b.z - a.z)
  const delays = new Array<number>(count)
  order.forEach(({ index }, rank) => { delays[index] = Math.round((rank / Math.max(1, count - 1)) * THROW_MS + Math.random() * 60) })
  return dice.map((die, index) => ({ ...die, delay: delays[index] }))
}

export function AnswerDice({ colors }: { colors: string[] }) {
  const room = useRef<HTMLButtonElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [round, setRound] = useState(0)
  const [landed, setLanded] = useState(() => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches)

  // A new throw each round.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const dice = useMemo(() => throwDice(colors.length), [colors.length, round])

  useLayoutEffect(() => {
    const element = room.current
    if (!element) return
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // Thrown as the room comes into view: as soon as its top shows.
  useEffect(() => {
    const element = room.current
    if (!element || landed) return
    let timer = 0
    const observer = new IntersectionObserver(([entry]) => {
      clearTimeout(timer)
      if (!entry.isIntersecting) return
      timer = window.setTimeout(() => { observer.disconnect(); setLanded(true) }, 0)
    }, { threshold: 0.05 })
    observer.observe(element)
    return () => { clearTimeout(timer); observer.disconnect() }
  }, [landed, round])

  // Thrown again: up out of sight at once, then down (two frames: drawn up first).
  useEffect(() => {
    if (!round) return
    let second = 0
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setLanded(true)) })
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second) }
  }, [round])

  // A die's size: the floor, turned and seen aslant (its dice over about 11 dice across
  // and 5.5 high, for 20; as much smaller as the floor is larger), filling most of the
  // room; a die over its edge is drawn over the page, not cut (landing.css).
  const { wide: FLOOR_W, deep: FLOOR_D } = floorFor(colors.length)
  const die = Math.max(8, (size.width / 14.5) * (11 / FLOOR_W))
  // Its shape, the same for all (in this size): six sides, each with its tile.
  const shape = useMemo(() => tiledCube(Math.round(die * 10) / 10), [die])

  return (
    <div className="quiz-review-dice">
      <button
        ref={room}
        type="button"
        className="dice-room"
        aria-label={`Tus ${colors.length} respuestas como dados, del color del partido al que más sumó cada una. Pulsa para tirarlos otra vez.`}
        onClick={() => { if (landed) { setLanded(false); setRound((each) => each + 1) } }}
      >
        <div className="dice-floor" data-landed={landed ? '' : undefined} style={{ '--s': `${die}px`, '--w': FLOOR_W, '--d': FLOOR_D, '--lift': `${-size.height * 1.3}px`, '--cube-body': 'var(--bg)' } as CSSProperties}>
          {size.width > 0 && dice.map((each, index) => ({ each, index })).sort((a, b) => a.each.z - b.each.z).map(({ each, index }) => (
            <div
              key={`${round}-${index}`}
              className="die"
              style={{
                '--x': each.x, '--z': each.z, '--yaw': `${each.yaw}deg`, '--tx': `${each.tumbleX}deg`, '--tz': `${each.tumbleZ}deg`, '--c': colors[index],
                transitionDelay: `${landed ? each.delay : 0}ms`, transitionDuration: landed ? `${FALL_MS}ms, 0ms` : '0ms', // its fall; showing up as it sets off
              } as CSSProperties}
            >
              {/* Its sides carry a rounded tile, in their own plane (landing.css). */}
              {shape.map((part, at) => <i key={at} style={part.style}>{part.tile && <b style={TILE} />}</i>)}
            </div>
          ))}
        </div>
      </button>
    </div>
  )
}
