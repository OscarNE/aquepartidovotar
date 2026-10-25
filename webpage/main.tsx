import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { App } from './App'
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
