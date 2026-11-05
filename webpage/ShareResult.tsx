import { useEffect, useRef, useState, type ReactNode } from 'react'
import { signedScore } from './score'

type Ranked = { id: string, name: string, shortName: string, color: string, similarity: number | null, covered: number }

// Who comes first: more than one if level in all the ranking goes by (calculateResults), none
// put ahead of the others.
export const winnersOf = <Party extends { similarity: number | null, covered: number }>(results: Party[]) =>
  results.filter((party) => party.similarity === results[0].similarity && party.covered === results[0].covered)
export const namesList = (names: string[]) => new Intl.ListFormat('es').format(names)

// Sharing the result. Everything is made here, in the browser: the text, the picture
// (a card with the brand, so a screenshot is never needed) and the links. The link
// shared is only the test's, never the result: an address carrying it would bring the
// person's political leaning to our server with every visit (docs/proteccion-datos.md).
const SITE = 'https://aquepartidovotar.es'
const TEST_URL = `${SITE}/test/`

// Below 0 there is no affinity to speak of: the closest is only the one you are least far from.
const below = (party: Ranked) => (party.similarity ?? 0) < 0

function shareText(winners: Ranked[]) {
  const score = signedScore(winners[0].similarity)
  const names = namesList(winners.map((party) => party.name))
  if (below(winners[0])) return `${winners.length > 1 ? 'Los que menos se alejan' : 'El que menos se aleja'} de mí en el test de Vota Mejor: ${names} (${score}). ¿Y de ti?`
  return `${winners.length > 1 ? 'Mis partidos más afines' : 'Mi partido más afín'} en el test de Vota Mejor: ${names} (${score}). ¿Y el tuyo?`
}

// The card: 1080 × 1350 (4:5, fits feeds and stories), white, the site's type.
async function drawCard(results: Ranked[], testTitle: string): Promise<Blob | null> {
  const [W, H] = [1080, 1350]
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const serif = 'Georgia, "Times New Roman", serif'
  const sans = 'Inter, "Helvetica Neue", Helvetica, Arial, sans-serif'
  const pad = 96
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, W, H)

  // The brand, top left, as in the header.
  const logo = new Image()
  logo.src = '/logo-vota-mejor.svg'
  await logo.decode().catch(() => undefined)
  if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, pad, 88, 72, 72)
  ctx.fillStyle = '#000'
  ctx.font = `800 46px ${sans}`
  ctx.textBaseline = 'middle'
  ctx.fillText('Vota Mejor', pad + 92, 126)

  const best = results[0]
  const winners = winnersOf(results)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#626262'
  ctx.font = `700 30px ${sans}`
  ctx.fillText(below(best)
    ? (winners.length > 1 ? 'LOS QUE MENOS SE ALEJAN DE MÍ' : 'EL QUE MENOS SE ALEJA DE MÍ')
    : (winners.length > 1 ? 'MIS COINCIDENCIAS MÁS CERCANAS' : 'MI COINCIDENCIA MÁS CERCANA'), pad, 300)

  // The winner (all, on a tie): its colour, its initials (as everyone knows it) and score.
  // Smaller together if they would run into the score.
  ctx.font = `700 92px ${serif}`
  const wide = winners.reduce((total, party) => total + 90 + ctx.measureText(party.shortName).width + 36, -36)
  const k = Math.min(1, 590 / wide)
  ctx.font = `700 ${92 * k}px ${serif}`
  let x = pad
  for (const party of winners) {
    ctx.fillStyle = party.color
    ctx.beginPath()
    ctx.roundRect(x, 412 - 60 * k, 62 * k, 62 * k, 14 * k)
    ctx.fill()
    ctx.fillStyle = '#000'
    ctx.fillText(party.shortName, x + 90 * k, 412)
    x += (90 + 36) * k + ctx.measureText(party.shortName).width
  }
  ctx.textAlign = 'right'
  ctx.font = `700 120px ${serif}`
  ctx.fillStyle = '#000'
  ctx.fillText(signedScore(best.similarity), W - pad, 420)
  ctx.textAlign = 'left'

  // The ranking: the first five, a line each.
  ctx.fillStyle = '#d4d4d4'
  ctx.fillRect(pad, 490, W - 2 * pad, 3)
  results.slice(0, 5).forEach((party, index) => {
    const y = 580 + index * 118
    ctx.fillStyle = party.color
    ctx.beginPath()
    ctx.roundRect(pad, y - 30, 30, 30, 7)
    ctx.fill()
    ctx.fillStyle = '#000'
    // Its initials, and its full name after them, quieter, if it fits before the score.
    ctx.font = `700 40px ${sans}`
    ctx.fillText(party.shortName, pad + 52, y)
    const after = pad + 52 + ctx.measureText(party.shortName).width + 16
    ctx.font = `500 40px ${sans}`
    if (party.name !== party.shortName && after + ctx.measureText(party.name).width <= W - pad - 110) {
      ctx.fillStyle = '#626262'
      ctx.fillText(party.name, after, y)
      ctx.fillStyle = '#000'
    }
    ctx.font = `700 40px ${sans}`
    ctx.textAlign = 'right'
    ctx.fillText(signedScore(party.similarity), W - pad, y)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#ececec'
    ctx.beginPath()
    ctx.roundRect(pad, y + 26, W - 2 * pad, 18, 9)
    ctx.fill()
    // From the middle, as on the page: right if it agrees, left if not; the middle marked.
    const middle = W / 2
    const reach = ((W / 2 - pad) * Math.abs(party.similarity ?? 0)) / 100
    ctx.fillStyle = party.color
    ctx.beginPath()
    ctx.roundRect((party.similarity ?? 0) < 0 ? middle - reach : middle, y + 26, reach, 18, 9)
    ctx.fill()
    ctx.fillStyle = '#9a9a9a'
    ctx.fillRect(middle - 1.5, y + 20, 3, 30)
  })

  ctx.fillStyle = '#626262'
  ctx.font = `400 30px ${sans}`
  ctx.fillText(`${testTitle} · Resultado orientativo`, pad, H - 160)
  ctx.fillStyle = '#000'
  ctx.font = `700 40px ${sans}`
  ctx.fillText('aquepartidovotar.es', pad, H - 100)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}

// `children`: what goes above the keys (the result's disclaimer, Quiz.tsx).
export function ShareResult({ results, testTitle, children }: { results: Ranked[], testTitle: string, children?: ReactNode }) {
  const best = results[0]
  const card = useRef<Promise<Blob | null> | null>(null)
  const [note, setNote] = useState('')
  // Made ahead, so the share sheet opens straight from the tap.
  useEffect(() => {
    card.current = drawCard(results, testTitle)
  }, [results, testTitle])
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(''), 2200)
    return () => clearTimeout(timer)
  }, [note])
  if (!best) return null

  const text = shareText(winnersOf(results))
  const copy = async (what: string, done: string) => {
    try {
      await navigator.clipboard.writeText(what)
      setNote(done)
    } catch {
      setNote('No se ha podido copiar')
    }
  }
  const share = async () => {
    const blob = await card.current
    const file = blob && new File([blob], 'mi-resultado-vota-mejor.png', { type: 'image/png' })
    const withFile = { text: `${text} ${TEST_URL}`, files: file ? [file] : [] }
    try {
      if (file && navigator.canShare?.(withFile)) return await navigator.share(withFile)
      if (navigator.share) return await navigator.share({ text, url: TEST_URL })
    } catch (error) {
      if ((error as Error).name === 'AbortError') return
    }
    // No share sheet (most computers): the text and link, copied.
    await copy(`${text} ${TEST_URL}`, 'Texto copiado: pégalo donde quieras')
  }
  const download = async () => {
    const blob = await card.current
    if (!blob) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'mi-resultado-vota-mejor.png'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  const encoded = encodeURIComponent(`${text} ${TEST_URL}`)

  return (
    <div className="quiz-share">
      {children}
      {/* The ways to share: a key each, its icon, its name for screen readers and as a
          tooltip; in the middle the phone's own share sheet (with the card). */}
      <ul className="quiz-share-links" aria-label="Compartir mi resultado">
        <li>
          <a title="WhatsApp" href={`https://wa.me/?text=${encoded}`} target="_blank" rel="noopener noreferrer">
            <span className="quiz-share-key"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19.1z" /><path d="M9.2 8.6c.2 2.9 3.2 5.9 6.2 6.2l.9-1.6-1.9-.9-.9.8a5 5 0 0 1-2.6-2.6l.8-.9-.9-1.9z" /></svg></span>
            <span className="sr-only">WhatsApp</span>
          </a>
        </li>
        <li>
          <a title="X" href={`https://x.com/intent/post?text=${encoded}`} target="_blank" rel="noopener noreferrer">
            <span className="quiz-share-key"><svg viewBox="0 0 24 24" aria-hidden="true"><path className="fill" d="M17.8 3h3l-6.6 7.5L22 21h-6.1l-4.8-6.3L5.6 21h-3l7.1-8L2.2 3h6.2l4.3 5.7zm-1 16.2h1.7L7.3 4.7H5.5z" /></svg></span>
            <span className="sr-only">X</span>
          </a>
        </li>
        {/* On ordenador, where there is room and seldom a share sheet, three more (landing.css
            shows them only there). */}
        <li className="quiz-share-wide">
          <a title="Telegram" href={`https://t.me/share/url?url=${encodeURIComponent(TEST_URL)}&text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
            <span className="quiz-share-key"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 4 3 11.2l6.2 2.1L18 7.5l-6.6 7.1 7 5.4z" /></svg></span>
            <span className="sr-only">Telegram</span>
          </a>
        </li>
        <li className="quiz-share-wide">
          <a title="Bluesky" href={`https://bsky.app/intent/compose?text=${encoded}`} target="_blank" rel="noopener noreferrer">
            <span className="quiz-share-key"><svg viewBox="0 0 24 24" aria-hidden="true"><path className="fill" d="M6.3 4.5C8.6 6.2 11.1 9.7 12 11.6c.9-1.9 3.4-5.4 5.7-7.1 1.7-1.2 4.3-2.2 4.3.8 0 .6-.3 5-.5 5.7-.7 2.5-3.3 3.2-5.6 2.8 4 .7 5 3 2.8 5.2-4.2 4.3-6-1.1-6.5-2.5L12 16l-.2.5c-.5 1.4-2.3 6.8-6.5 2.5-2.2-2.2-1.2-4.5 2.8-5.2-2.3.4-4.9-.3-5.6-2.8C2.3 10.3 2 5.9 2 5.3c0-3 2.6-2 4.3-.8z" /></svg></span>
            <span className="sr-only">Bluesky</span>
          </a>
        </li>
        <li className="quiz-share-wide">
          <a title="LinkedIn" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(TEST_URL)}`} target="_blank" rel="noopener noreferrer">
            <span className="quiz-share-key"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><path d="M8 11v5.5M8 7.8v.01M11.5 16.5V11m0 2.8a2.6 2.6 0 0 1 5.2 0v2.7" /></svg></span>
            <span className="sr-only">LinkedIn</span>
          </a>
        </li>
        <li>
          <button type="button" title="Compartir" onClick={share}>
            <span className="quiz-share-key"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4" /><path d="M6 11v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-8" /></svg></span>
            <span className="sr-only">Compartir</span>
          </button>
        </li>
        <li>
          <button type="button" title="Copiar enlace" onClick={() => copy(TEST_URL, 'Enlace copiado')}>
            <span className="quiz-share-key"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg></span>
            <span className="sr-only">Copiar enlace</span>
          </button>
        </li>
        <li>
          <button type="button" title="Descargar imagen" onClick={download}>
            <span className="quiz-share-key"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14" /></svg></span>
            <span className="sr-only">Descargar</span>
          </button>
        </li>
      </ul>
      <p className="quiz-share-note" aria-live="polite">{note}</p>
    </div>
  )
}
