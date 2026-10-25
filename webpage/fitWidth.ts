// Lines that fill their column edge to edge, their size from their width: an element
// marked `data-fit` with its text in one inner element (landing.css keeps it on one
// line). Called after layout, and again on resize or once the fonts are in.
// `data-fit="shrink"`: only made smaller when it would not fit (short titles keep their
// size instead of growing huge).
export function fitWidth(root: ParentNode = document) {
  for (const line of root.querySelectorAll<HTMLElement>('[data-fit]')) {
    const text = line.firstElementChild as HTMLElement | null
    if (!text) continue
    line.style.fontSize = ''
    const size = parseFloat(getComputedStyle(line).fontSize)
    const scale = line.clientWidth / text.offsetWidth
    if (line.dataset.fit === 'shrink' && scale >= 1) continue
    line.style.fontSize = `${Math.floor(size * scale * 10) / 10}px`
  }
}
