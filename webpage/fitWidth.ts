// Lines that fill their column edge to edge, their size from their width: an element
// marked `data-fit` with its text in one inner element (landing.css keeps it on one
// line). Called after layout, and again on resize or once the fonts are in.
// `data-fit="shrink"`: only made smaller when it would not fit (short titles keep their
// size instead of growing huge).
// All reset, then all measured, then all sized: one layout for the lot, not one per line.
export function fitWidth(root: ParentNode = document) {
  const lines = [...root.querySelectorAll<HTMLElement>('[data-fit]')].filter((line) => line.firstElementChild)
  for (const line of lines) line.style.fontSize = ''
  const sizes = lines.map((line) => {
    const text = line.firstElementChild as HTMLElement
    const size = parseFloat(getComputedStyle(line).fontSize)
    const scale = line.clientWidth / text.offsetWidth
    return line.dataset.fit === 'shrink' && scale >= 1 ? null : Math.floor(size * scale * 10) / 10
  })
  lines.forEach((line, index) => { if (sizes[index] !== null) line.style.fontSize = `${sizes[index]}px` })
}
