import type { CSSProperties } from 'react'
import { polygon, type Point } from './AnswerDice'
import { CUBE_PARTIES } from './Cube'

// A topic's figure, of toy blocks standing on the floor. Vivienda: a little house, eight
// cubes two by two by two and a roof on them, two prisms one behind the other, their gable
// ends to the front; a few cubes left over around it. Inmigración: two groups of cubes, one
// hopping over from one to the other every little while. Cubes like the rolling ones (a body in the
// page's colour, a rounded sticker on each side), each block in one party's colour.
// Static (the topic pages are, Topics.tsx): built here, at a cube of SIZE px (landing.css
// scales it to the column); main.tsx drops the blocks into place, one on another, once the
// page is shown, and again on a click. Only where landing.css shows it (ordenador).

const SIZE = 100
// The roof's height, of a cube.
const PEAK = 1
const color = (name: string) => CUBE_PARTIES.find((party) => party.name === name)!.color

// `mixed`: each side another party's colour (as the rolling cubes), starting from `c`'s.
type Block = { x: number, y: number, z: number, c: string, yaw?: number, roof?: boolean, mixed?: boolean, spot?: number }
// x to the right, y up, z towards the viewer, in cubes (a cube's centre; a roof's base
// middle): set down in this order, from the back and the ground up (main.tsx centres it).
const HOUSE: Block[] = [
  { x: 0, y: 0, z: 0, c: color('Vox') },
  { x: 1, y: 0, z: 0, c: color('ERC') },
  { x: 0, y: 0, z: 1, c: color('PSOE') },
  { x: 1, y: 0, z: 1, c: color('PP') },
  { x: 0, y: 1, z: 0, c: color('Sumar') },
  { x: 1, y: 1, z: 0, c: color('Vox') },
  { x: 0, y: 1, z: 1, c: color('ERC') },
  { x: 1, y: 1, z: 1, c: color('Sumar') },
  { x: 0.5, y: 1.5, z: 0, c: color('Junts'), roof: true },
  { x: 0.5, y: 1.5, z: 1, c: color('Junts'), roof: true },
  // Left over on the floor.
  { x: -2.5, y: 0, z: 0.9, c: color('ERC'), yaw: 12 },
  { x: -2.6, y: 0, z: -1.9, c: color('PP'), yaw: -20 },
  { x: 3.1, y: 0, z: -2.0, c: color('PSOE'), yaw: 8 },
  { x: 3.6, y: 0, z: 1.4, c: color('Junts'), yaw: 25 },
]

// Cubes with each side of another colour (as the rolling ones).
const MIXED: string[] = CUBE_PARTIES.map((party) => party.color)
const MIXED_FROM = (first: string, side: number) => MIXED[(MIXED.indexOf(first) + side) % MIXED.length]

// Two groups of cubes on the floor, one each side, a few spots free in each: every little
// while one of them hops over to the other group (main.tsx), and so on, back and forth.
// The spots, left then right (x, z in cubes), and which ones the cubes start on.
const SPOTS = [-4.3, -2.7, 2.7, 4.3].flatMap((x) => [-2, 0, 2].map((z) => ({ x, z })))
const TWO_GROUPS: Block[] = [0, 1, 2, 4, 6, 9, 11].map((spot, at) => ({
  ...SPOTS[spot], y: 0, c: MIXED[(at * 5) % MIXED.length], mixed: true, spot, yaw: [10, -15, 22, -8, 30, 5, -25][at],
}))

const FIGURES: Record<string, Block[]> = { vivienda: HOUSE, inmigracion: TWO_GROUPS }
// Where the cubes of a figure that moves on may go (in the floor's units, as --x and --z).
const MOVES: Record<string, { x: number, z: number }[]> = { inmigracion: SPOTS.map(({ x, z }) => ({ x: x - 0.5, z: z - 0.5 })) }

// A roof's sides, around the middle of its base (CSS axes: y down, z towards the viewer;
// its ridge from front to back, two cubes wide, one deep): its two slopes, left and right,
// its two gable ends, front and back, and its base. Each in the page's colour with its
// sticker (landing.css): rounded on the slopes, a smaller triangle on the ends.
const roof = (() => {
  const [w, h, d] = [SIZE, SIZE * PEAK, SIZE / 2]
  const sides: [Point[], Point][] = [
    [[[-w, 0, -d], [-w, 0, d], [0, -h, d], [0, -h, -d]], [-h, -w, 0]],
    [[[w, 0, d], [w, 0, -d], [0, -h, -d], [0, -h, d]], [h, -w, 0]],
    [[[-w, 0, d], [w, 0, d], [0, -h, d]], [0, 0, 1]],
    [[[w, 0, -d], [-w, 0, -d], [0, -h, -d]], [0, 0, -1]],
    [[[-w, 0, -d], [w, 0, -d], [w, 0, d], [-w, 0, d]], [0, 1, 0]],
  ]
  return sides.map(([points, outward]) => {
    const length = Math.hypot(...outward)
    const { style } = polygon(points, outward.map((v) => v / length) as Point)
    // A gable end's sticker: its triangle drawn in towards its middle.
    const corners = style.clipPath?.toString().match(/[\d.]+px [\d.]+px/g)?.map((pair) => pair.split(' ').map(parseFloat))
    let sticker: string | undefined
    if (corners) {
      const [mx, my] = [corners.reduce((s, p) => s + p[0], 0) / 3, corners.reduce((s, p) => s + p[1], 0) / 3]
      sticker = `polygon(${corners.map(([x, y]) => `${(mx + (x - mx) * 0.66).toFixed(1)}px ${(my + (y - my) * 0.66).toFixed(1)}px`).join(',')})`
    }
    return { style: { ...style, background: undefined, '--tile': undefined, '--sticker': sticker } as CSSProperties, gable: !!corners }
  })
})()

export function TopicFigure({ topic }: { topic: string }) {
  const blocks = FIGURES[topic]
  if (!blocks) return null
  return (
    <div className="topic-house" data-figure={topic} aria-hidden="true">
      <div className="house-floor" data-spots={MOVES[topic] && JSON.stringify(MOVES[topic])} style={{ '--cube': `${SIZE}px` } as CSSProperties}>
        {blocks.map((block, index) => (
          <div
            key={index}
            className={block.roof ? 'house-block house-roof' : 'house-block'}
            data-spot={block.spot}
            style={{
              '--x': block.x - 0.5, '--y': block.y, '--z': block.z - 0.5, '--yaw': `${block.yaw ?? 0}deg`, '--c': block.c,
              '--at': `${index * 55}ms`, '--tx': `${block.roof ? 0 : index % 2 ? 180 : -90}deg`,
            } as CSSProperties}
          >
            {block.roof
              ? roof.map((side, at) => <i key={at} style={side.style} data-gable={side.gable || undefined} />)
              : Array.from({ length: 6 }, (_, side) => <span key={side} style={block.mixed ? { '--c': MIXED_FROM(block.c, side) } as CSSProperties : undefined} />)}
          </div>
        ))}
      </div>
    </div>
  )
}
