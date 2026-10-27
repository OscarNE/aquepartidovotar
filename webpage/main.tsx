import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { App, followHeaderHidden, themeLabel } from './App'
import { fitWidth } from './fitWidth'
import { paceRollingFloor } from './RollingCubes'

const root = document.getElementById('root')
if (root) {
  // One bundle, two pages: the test page lives under /test/ (TEST_PAGE).
  const page = location.pathname.startsWith('/test/') ? 'test' : 'landing'
  const app = <StrictMode><App page={page} /></StrictMode>
  if (root.hasChildNodes()) {
    hydrateRoot(root, app)
  } else {
    createRoot(root).render(app)
  }
} else {
  // The header hides while scrolling down, as on the landing (SiteHeader).
  const header = document.querySelector<HTMLElement>('.landing-header')
  if (header) followHeaderHidden((hidden) => header.toggleAttribute('data-hidden', hidden))
  // The theme switch (StaticThemeToggle): as on the landing (App.tsx, useTheme), the
  // choice remembered, the page and the browser's bar in the other theme, cross-faded.
  for (const toggle of document.querySelectorAll<HTMLElement>('[data-theme-toggle]')) {
    const page = toggle.closest<HTMLElement>('.landing')
    const label = () => {
      const text = themeLabel(page?.dataset.theme === 'dark' ? 'dark' : 'light')
      toggle.setAttribute('aria-label', text)
      toggle.title = text
    }
    label()
    toggle.addEventListener('click', () => {
      const next = page?.dataset.theme === 'dark' ? 'light' : 'dark'
      try { localStorage.setItem('theme', next) } catch { /* Storage may be disabled. */ }
      const apply = () => {
        document.documentElement.dataset.theme = next
        if (page) page.dataset.theme = next
        document.querySelector('meta[name=theme-color]')?.setAttribute('content', next === 'dark' ? '#161616' : '#ffffff')
        label()
      }
      if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) apply()
      else document.startViewTransition(apply)
    })
  }
  // Searches over a list (Fuentes' votes): every word, no accents nor capitals.
  const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  for (const input of document.querySelectorAll<HTMLInputElement>('input[data-filter]')) {
    const name = input.dataset.filter
    const list = document.querySelector(`[data-filter-list="${name}"]`)
    const count = document.querySelector(`[data-filter-count="${name}"]`)
    if (!list) continue
    const items = [...list.children] as HTMLElement[]
    input.addEventListener('input', () => {
      const words = plain(input.value).split(/\s+/).filter(Boolean)
      let shown = 0
      for (const item of items) {
        const hit = words.every((word) => plain(item.textContent ?? '').includes(word))
        item.hidden = !hit
        if (hit) shown++
      }
      if (count) count.textContent = words.length ? (shown ? `${shown} de ${items.length} votaciones` : 'Ninguna votación con esas palabras') : `${items.length} votaciones`
    })
  }
  // Lines that fill their column (data-fit), now and when the fonts or the width change.
  const fit = () => fitWidth()
  fit()
  document.fonts?.ready.then(fit)
  addEventListener('resize', fit)
  // A static page with the rolling cubes (Metodología): their pace, from the floor's width.
  for (const floor of document.querySelectorAll<HTMLElement>('.rolling-floor')) {
    paceRollingFloor(floor)
    addEventListener('resize', () => paceRollingFloor(floor))
  }
  // A topic page: its tests' party squares come in from the right edge as the tests come
  // into view, one after another, falling sideways into their places (landing.css).
  for (const slots of document.querySelectorAll<HTMLElement>('.topic-sources-list .sticker-slots')) {
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      seen.disconnect()
      slots.querySelectorAll<HTMLElement>('i').forEach((square, index) => {
        square.style.setProperty('--from', `${innerWidth - square.getBoundingClientRect().left + 8}px`)
        square.style.setProperty('--at', `${index * 70}ms`)
      })
      slots.dataset.in = ''
    }, { threshold: 1 })
    seen.observe(slots)
  }
  // A topic page's head is its first screen: its lede grows (--lede-k, landing.css) until
  // the head and the room before the tests' band fill the screen, no further.
  const fitLede = () => {
    const page = document.querySelector<HTMLElement>('.method:has(> .topic-tests)')
    const lede = page?.querySelector<HTMLElement>(':scope > .method-lede')
    const band = page?.querySelector<HTMLElement>(':scope > .topic-tests')
    if (!page || !lede || !band || !matchMedia('(min-width: 900px) and (orientation: landscape) and (not (pointer: coarse))').matches) return
    const fits = (k: number) => {
      page.style.setProperty('--lede-k', String(k))
      return band.getBoundingClientRect().top + scrollY <= innerHeight
    }
    if (!fits(1)) return
    // Never past a reading size, however much screen there is.
    let [low, high] = [1, Math.max(1, Math.min(1.8, 32 / parseFloat(getComputedStyle(lede).fontSize)))]
    for (let step = 0; step < 12; step++) {
      const mid = (low + high) / 2
      if (fits(mid)) low = mid
      else high = mid
    }
    fits(low)
  }
  fitLede()
  document.fonts?.ready.then(fitLede)
  addEventListener('resize', fitLede)
  // A topic page's figure (TopicFigure.tsx): measured standing (no fall meanwhile), then
  // scaled to fit its room beside the head and placed in it, centred across, its lowest
  // block level with the lede's last line but one; its blocks dropped into place once the
  // page is shown (also on coming back to it), and again on a click (back up at once, then down).
  for (const house of document.querySelectorAll<HTMLElement>('.topic-house')) {
    const floor = house.querySelector<HTMLElement>('.house-floor')
    const lede = house.parentElement?.querySelector<HTMLElement>('.method-lede')
    if (!floor) continue
    const place = () => {
      const landed = 'landed' in floor.dataset
      floor.dataset.measuring = ''
      floor.dataset.landed = ''
      const lift = lede ? parseFloat(getComputedStyle(lede).lineHeight) || 0 : 0
      // The scale changes how it is seen (the perspective): a few rounds settle it.
      for (let round = 0; round < 3; round++) {
        const room = house.getBoundingClientRect()
        let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
        for (const part of floor.querySelectorAll('.house-block > *')) {
          const box = part.getBoundingClientRect()
          ;[left, top, right, bottom] = [Math.min(left, box.left), Math.min(top, box.top), Math.max(right, box.right), Math.max(bottom, box.bottom)]
        }
        const k = parseFloat(house.style.getPropertyValue('--house-k')) || 1
        const fit = Math.min(room.width / (right - left), (room.height - lift) / (bottom - top))
        const [x, y] = [floor.offsetLeft, floor.offsetTop]
        house.style.setProperty('--house-k', String(Math.min(1.3, k * fit)))
        house.style.setProperty('--house-x', `${x + room.left + room.width / 2 - (left + right) / 2}px`)
        house.style.setProperty('--house-y', `${y + room.bottom - lift - bottom}px`)
      }
      if (!landed) delete floor.dataset.landed
      void floor.offsetWidth
      delete floor.dataset.measuring
    }
    place()
    document.fonts?.ready.then(place)
    addEventListener('resize', place)
    const drop = () => requestAnimationFrame(() => requestAnimationFrame(() => { floor.dataset.landed = '' }))
    drop()
    const again = () => { delete floor.dataset.landed; drop() }
    // A figure whose cubes move on (data-spots, TopicFigure.tsx): every little while one
    // hops over to a free spot of the other group, up in an arc and turning a whole turn on
    // its way (back in its pose as it lands), while the page is in view. Not with reduced motion.
    const spots = floor.dataset.spots ? JSON.parse(floor.dataset.spots) as { x: number, z: number }[] : null
    if (spots && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const cube = parseFloat(getComputedStyle(floor).getPropertyValue('--cube')) || 100
      const side = (spot: number) => (spots[spot].x < 0 ? 0 : 1)
      let hopping = false
      setInterval(() => {
        if (hopping || document.hidden || !('landed' in floor.dataset)) return
        const blocks = [...floor.querySelectorAll<HTMLElement>('.house-block[data-spot]')]
        const taken = new Set(blocks.map((block) => Number(block.dataset.spot)))
        const block = blocks[Math.floor(Math.random() * blocks.length)]
        const from = Number(block.dataset.spot)
        const free = spots.map((_, spot) => spot).filter((spot) => side(spot) !== side(from) && !taken.has(spot))
        if (!free.length) return
        const to = free[Math.floor(Math.random() * free.length)]
        const [a, b] = [spots[from], spots[to]]
        const yaw = block.style.getPropertyValue('--yaw')
        const turn = Math.sign(b.x - a.x)
        const start = performance.now()
        hopping = true
        block.dataset.spot = String(to)
        block.style.transition = 'none'
        const frame = (now: number) => {
          const t = Math.min(1, (now - start) / 800)
          const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
          const [x, z, y] = [a.x + (b.x - a.x) * e, a.z + (b.z - a.z) * e, Math.sin(Math.PI * t) * 1.8]
          block.style.transform = `translate3d(${x * cube}px, ${(-y + 0.4) * cube}px, ${z * cube}px) rotateY(${yaw}) rotateZ(${-360 * e * turn}deg)`
          if (t < 1) return requestAnimationFrame(frame)
          block.style.setProperty('--x', String(b.x))
          block.style.setProperty('--z', String(b.z))
          block.style.transform = ''
          block.style.transition = ''
          hopping = false
        }
        requestAnimationFrame(frame)
      }, 1600)
    }
    house.addEventListener('click', again)
    // Back on the page from another (the browser keeps it as it was left): built again.
    addEventListener('pageshow', (event) => { if (event.persisted) again() })
  }
  // A topic page (static, no root): its «Comenzar test» keys open the site's test on the
  // topic's questions, over the page; left, the page comes back where it was.
  document.addEventListener('click', (event) => {
    const key = (event.target as Element).closest<HTMLElement>('[data-topic-test]')
    const page = document.querySelector<HTMLElement>('.landing')
    if (!key || !page) return
    const only = (key.dataset.questions ?? '').split(',').filter(Boolean)
    const test = key.dataset.topicTest === 'votaciones' ? 'votaciones' : 'programas'
    const holder = document.createElement('div')
    document.body.append(holder)
    const quiz = createRoot(holder)
    const back = scrollY
    const leave = () => {
      quiz.unmount()
      holder.remove()
      page.style.display = ''
      scrollTo(0, back)
    }
    // Hidden by its style (the .landing grid would override the hidden attribute).
    page.style.display = 'none'
    scrollTo(0, 0)
    quiz.render(<StrictMode><App start={{ test, length: 20, only }} onLeave={leave} /></StrictMode>)
  })
}
