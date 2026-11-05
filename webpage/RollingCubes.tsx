import { useEffect, useRef, type CSSProperties } from 'react'
import { CUBE_PARTIES } from './Cube'

// Each cube: its size (px), how far back on the floor it rolls (0 at the back, 1 at the
// front), how long a quarter turn takes (s) and how far along its way it is when the
// page loads.
const CUBES = [
  { size: 64, depth: 0.12, turn: 0.62, at: 0.7 },
  { size: 56, depth: 0.32, turn: 0.58, at: 0.2 },
  { size: 72, depth: 0.5, turn: 0.66, at: 0.45 },
  { size: 60, depth: 0.68, turn: 0.55, at: 0.9 },
  { size: 76, depth: 0.76, turn: 0.68, at: 0.1 },
]

// The space under the methodology, where party cubes roll by, each side a different
// party, on a bare floor. Pure CSS (landing.css); the only
// measuring here is the floor's width, and from it how long each trip takes, so that a
// cube moves one side per quarter turn and never slides.
// Also called on the static pages (main.tsx), where the component is not hydrated.
// The sizes are scaled by --roll-k (landing.css: larger on ordenador), here too.
export function paceRollingFloor(floor: HTMLElement) {
  const width = floor.clientWidth
  const scale = parseFloat(getComputedStyle(floor).getPropertyValue('--roll-k')) || 1
  floor.style.setProperty('--w', `${width}px`)
  for (const lane of floor.querySelectorAll<HTMLElement>('.rolling-lane')) {
    const { turn } = CUBES[Number(lane.dataset.cube)]
    const size = CUBES[Number(lane.dataset.cube)].size * scale
    lane.style.setProperty('--trip', `${((width + 3 * size) / size) * turn}s`)
  }
}

export function RollingCubes() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const floor = ref.current
    if (!floor) return
    const pace = () => paceRollingFloor(floor)
    pace()
    addEventListener('resize', pace)
    return () => removeEventListener('resize', pace)
  }, [])

  return (
    <div className="rolling-cubes" aria-hidden="true">
      <div ref={ref} className="rolling-floor">
        {CUBES.map((cube, i) => (
          <div
            key={i}
            className="rolling-lane"
            data-cube={i}
            style={{ '--size': `${cube.size}px`, '--depth': cube.depth, '--turn': `${cube.turn}s`, '--at': cube.at } as CSSProperties}
          >
            <i className="rolling-shadow" />
            <div className="rolling-lift">
              <div className="rolling-cube">
                {CUBE_PARTIES.map((_, side) => (
                  <i key={side} style={{ '--c': CUBE_PARTIES[(side + i) % CUBE_PARTIES.length].color } as CSSProperties} />
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
