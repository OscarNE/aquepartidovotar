import { useEffect, useRef, useState } from 'react'

type Ranked = { id: string, name: string, shortName: string, color: string, similarity: number }

// Sharing the result. Everything is made here, in the browser: the text, the picture
// (a card with the brand, so a screenshot is never needed) and the links. The link
// shared is only the test's, never the result: an address carrying it would bring the
// person's political leaning to our server with every visit (docs/proteccion-datos.md).
const SITE = 'https://aquepartidovotar.es'
const TEST_URL = `${SITE}/test/`

function shareText(best: Ranked) {
  return `Mi partido más afín en el test de Vota Mejor: ${best.name} (${best.similarity}/100). ¿Y el tuyo?`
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
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#626262'
  ctx.font = `700 30px ${sans}`
  ctx.fillText('MI COINCIDENCIA MÁS CERCANA', pad, 300)

  // The winner: its colour, its initials (as everyone knows it) and score.
  ctx.font = `700 92px ${serif}`
  const name = best.shortName
  ctx.fillStyle = best.color
  ctx.beginPath()
  ctx.roundRect(pad, 352, 62, 62, 14)
  ctx.fill()
  ctx.fillStyle = '#000'
  ctx.fillText(name, pad + 90, 412)
  ctx.textAlign = 'right'
  ctx.font = `700 34px ${sans}`
  const outOf = ctx.measureText('/100').width
  ctx.fillStyle = '#626262'
  ctx.fillText('/100', W - pad, 420)
  ctx.font = `700 120px ${serif}`
  ctx.fillStyle = '#000'
  ctx.fillText(String(best.similarity), W - pad - outOf - 6, 420)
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
    ctx.fillText(String(party.similarity), W - pad, y)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#ececec'
    ctx.beginPath()
    ctx.roundRect(pad, y + 26, W - 2 * pad, 18, 9)
    ctx.fill()
    ctx.fillStyle = party.color
    ctx.beginPath()
    ctx.roundRect(pad, y + 26, ((W - 2 * pad) * party.similarity) / 100, 18, 9)
    ctx.fill()
  })

  ctx.fillStyle = '#626262'
  ctx.font = `400 30px ${sans}`
  ctx.fillText(`${testTitle} · Resultado orientativo`, pad, H - 160)
  ctx.fillStyle = '#000'
  ctx.font = `700 40px ${sans}`
  ctx.fillText('aquepartidovotar.es', pad, H - 100)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}

export function ShareResult({ results, testTitle }: { results: Ranked[], testTitle: string }) {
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

  const text = shareText(best)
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
      <button className="start-test-link quiz-share-main" type="button" onClick={share}>Compartir mi resultado</button>
      {/* The other ways: a key with its icon, its name for screen readers and as a tooltip. */}
      <ul className="quiz-share-links" aria-label="Otras formas de compartir">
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
        <li>
          <a title="Telegram" href={`https://t.me/share/url?url=${encodeURIComponent(TEST_URL)}&text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
            <span className="quiz-share-key"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 4 3 11.2l5.8 2.1L11 19l3-3.8 4.6 3.4z" /><path d="m8.8 13.3 9-6.3-6.8 8.2" /></svg></span>
            <span className="sr-only">Telegram</span>
          </a>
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
