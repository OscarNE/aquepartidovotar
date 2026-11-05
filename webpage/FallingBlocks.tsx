import type { CSSProperties } from 'react'
import { CUBE_PARTIES } from './Cube'

// Inmigración's figure: a never-ending stream of cubes falling through its room from top
// to bottom, spinning as they fall (in the page's plane: its sides stay squares), fading away as they reach its foot. Cubes like the
// house's (a body in the page's colour, a rounded sticker on each side), each in one
// party's colour. Static (the topic pages are, Topics.tsx): each cube's lane, size, pace
// and turn are fixed here (a seeded draw, the same on every build); the fall is CSS
// (landing.css), already under way when the page shows (negative delays). Only where
// landing.css shows its room (ordenador, the place of Vivienda's house).

const COUNT = 44

// A small seeded generator (mulberry32): the same stream every build.
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const CUBES = (() => {
  const random = seeded(29)
  return Array.from({ length: COUNT }, (_, index) => {
    const duration = 5 + random() * 3
    return {
      // Lanes spread across the room evenly, each nudged a little off its place.
      x: ((index + 0.2 + random() * 0.6) / COUNT) * 100,
      size: 0.7 + random() * 0.6,
      duration,
      delay: -random() * duration,
      // Seen from a little above, turned on the upright between 20° and 70°: three sides,
      // each a fair square; while falling it only turns in the page's plane, so it stays so.
      yaw: 20 + Math.round(random() * 50),
      spin: (random() < 0.5 ? -1 : 1) * (90 + Math.round(random() * 180)),
      color: CUBE_PARTIES[Math.floor(random() * CUBE_PARTIES.length)].color,
    }
  })
})()

export function FallingBlocks() {
  return (
    <div className="topic-house topic-flow" aria-hidden="true">
      {CUBES.map((cube, index) => (
        <div
          key={index}
          className="flow-block"
          style={{
            '--x': (cube.x / 100).toFixed(3), '--k': cube.size.toFixed(2), '--c': cube.color,
            '--fall': `${cube.duration.toFixed(2)}s`, '--at': `${cube.delay.toFixed(2)}s`, '--spin': `${cube.spin}deg`, '--yaw': `${cube.yaw}deg`,
          } as CSSProperties}
        >
          {Array.from({ length: 6 }, (_, side) => <span key={side} />)}
        </div>
      ))}
    </div>
  )
}
