// The question, the answers and the context are justified, but not where it would leave holes: a text with a line
// whose spaces would each have to grow by more than this (in em) to fill it, set ragged,
// is left ragged (data-ragged).
const JUSTIFY_MAX_GAP = 0.45

export function justifyWhereItReads(root: HTMLElement) {
  for (const text of root.querySelectorAll<HTMLElement>('.quiz-copy h1, .quiz-answer > span, .quiz-context-sheet p')) {
    text.dataset.ragged = ''
    const style = getComputedStyle(text)
    const textRight = text.getBoundingClientRect().right - parseFloat(style.paddingRight)
    const em = parseFloat(style.fontSize)
    // Each line's words, from where each one is drawn.
    const lines = new Map<number, { left: number, right: number, words: number }>()
    const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const word of (node.textContent ?? '').matchAll(/\S+/g)) {
        range.setStart(node, word.index)
        range.setEnd(node, word.index + word[0].length)
        for (const rect of range.getClientRects()) {
          // The bigger letter starts a little higher: same line within half an em.
          const top = [...lines.keys()].find((key) => Math.abs(key - rect.top) < em / 2) ?? rect.top
          const line = lines.get(top)
          if (line) Object.assign(line, { left: Math.min(line.left, rect.left), right: Math.max(line.right, rect.right), words: line.words + 1 })
          else lines.set(top, { left: rect.left, right: rect.right, words: 1 })
        }
      }
    }
    const holes = [...lines.values()].slice(0, -1).some(({ right, words }) =>
      (textRight - right) / Math.max(words - 1, 1) > JUSTIFY_MAX_GAP * em)
    if (!holes) delete text.dataset.ragged
  }
}
