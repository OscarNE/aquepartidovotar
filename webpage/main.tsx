import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { App } from './App'
import { followHeaderHidden, themeLabel } from './SiteChrome'
import { fitWidth } from './fitWidth'
import { LANGUAGES, storeLanguage, storedLanguage, type LanguageCode } from './language'
import { paceRollingFloor } from './RollingCubes'

// The language chosen in the menu (language.ts), on every page: the choice shown and kept;
// another than Spanish says, in that language, that its translation is on its way.
const showLanguage = (code: LanguageCode) => {
  const language = LANGUAGES.find((each) => each.code === code)
  for (const button of document.querySelectorAll<HTMLElement>('[data-language]')) button.setAttribute('aria-pressed', String(button.dataset.language === code))
  for (const soon of document.querySelectorAll<HTMLElement>('.site-language-soon')) {
    soon.textContent = language?.soon ?? ''
    soon.lang = code
  }
}
document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('[data-language]')
  if (!button) return
  const code = button.dataset.language as LanguageCode
  try { storeLanguage(code) } catch { /* Storage may be disabled. */ }
  showLanguage(code)
})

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
  // The theme switch (StaticThemeToggle): as on the landing (SiteChrome.tsx, useTheme), the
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
  // The methodology's figure (MergeCube.tsx): the piece slides into its gap; again on a click. Shown done with reduced motion.
  for (const merge of document.querySelectorAll<HTMLElement>('.merge')) {
    let timers: number[] = []
    const steps = ['in']
    const play = () => {
      timers.forEach(clearTimeout)
      merge.dataset.reset = ''
      for (const step of steps) delete merge.dataset[step]
      void merge.offsetWidth
      delete merge.dataset.reset
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (const step of steps) merge.dataset[step] = ''
        return
      }
      timers = [300].map((at, index) => window.setTimeout(() => { merge.dataset[steps[index]] = '' }, at))
    }
    play()
    merge.addEventListener('click', play)
    addEventListener('pageshow', (event) => { if (event.persisted) play() })
  }
  // A topic page's head is its first screen: its lede grows (--lede-k, landing.css) until
  // the head and the room before the tests' band fill the screen, no further; the band
  // starts at the screen's foot (--head-rest).
  const fitLede = () => {
    const page = document.querySelector<HTMLElement>('.method:has(> .topic-tests)')
    const lede = page?.querySelector<HTMLElement>(':scope > .method-lede')
    const band = page?.querySelector<HTMLElement>(':scope > .topic-tests')
    if (!page || !lede || !band || !matchMedia('(min-width: 1024px) and (orientation: landscape) and (not (pointer: coarse))').matches) return
    const fits = (k: number) => {
      page.style.setProperty('--lede-k', String(k))
      page.style.setProperty('--head-rest', '0px')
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
    // The lede grows a line at a time: what is left of the screen under it goes above the band.
    page.style.setProperty('--head-rest', `${Math.max(0, innerHeight - band.getBoundingClientRect().top - scrollY)}px`)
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
      // Its foot that far over the room's (beside the lede: a line of it), unless landing.css
      // says otherwise (--house-lift: over the name on tablet, none).
      const own = getComputedStyle(house).getPropertyValue('--house-lift').trim()
      const lift = own ? parseFloat(own) || 0 : lede ? parseFloat(getComputedStyle(lede).lineHeight) || 0 : 0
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
    quiz.render(<StrictMode><App start={{ test, length: only.length, only }} onLeave={leave} /></StrictMode>)
  })
}

// The language kept from a visit before, shown in the menu: now, and each time the menu
// opens (a page React draws may not have drawn it yet).
const showStoredLanguage = () => { try { showLanguage(storedLanguage()) } catch { /* Storage may be disabled. */ } }
showStoredLanguage()
document.addEventListener('toggle', (event) => { if ((event.target as Element).matches?.('.site-navigation')) showStoredLanguage() }, true)
