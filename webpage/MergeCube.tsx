import type { CSSProperties } from 'react'
import { CUBE_PARTIES } from './Cube'

// The methodology's figure: a block of three by three by three cubes, all of one plain
// tone, one missing from its front; a piece with sides of every colour slides into the gap
// (the block stays plain: in colour it would be the landing's cube). Static (prerender.mjs):
// main.tsx plays it once the page is shown and again on a click. Only where landing.css shows it (ordenador).

// Its sides' colours, in the order of a cube's sides (landing.css): front, back, right,
// left, top, bottom.
const SIDES = ['PSOE', 'PP', 'Vox', 'ERC', 'Junts', 'Sumar'].map((name) => CUBE_PARTIES.find((party) => party.name === name)!.color)
// The gap: the front layer's, on the right, in the middle (x right, y down, z to the viewer).
const GAP = { x: 1, y: 0, z: 1 }

const sides = () => SIDES.map((color, side) => <span key={side} style={{ '--side': color } as CSSProperties} />)

export function MergeCube() {
  const bits = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => ({ x, y, z }))))
    .filter(({ x, y, z }) => !(x === GAP.x && y === GAP.y && z === GAP.z))
  return (
    <div className="merge" aria-hidden="true">
      <div className="merge-scene">
        {bits.map((bit, index) => (
          <div key={index} className="merge-bit" style={{ '--x': bit.x, '--y': bit.y, '--z': bit.z } as CSSProperties}>{sides()}</div>
        ))}
        <div className="merge-bit merge-piece" style={{ '--x': GAP.x, '--y': GAP.y, '--z': GAP.z } as CSSProperties}>{sides()}</div>
      </div>
    </div>
  )
}
