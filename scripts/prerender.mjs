import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

// Use Vite's TSX/CSS transforms to render the same component as the browser.
// No server is required in production: the result ships in dist/index.html.
const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  appType: 'custom',
})
try {
  const { render, renderSketch } = await server.ssrLoadModule('/webpage/prerender.tsx')
  const markup = render()
  const template = await readFile('dist/index.html', 'utf8')
  const placeholder = '<div id="root"></div>'
  assert.equal(template.split(placeholder).length, 2, 'Expected one empty root')
  const html = template.replace(placeholder, () => `<div id="root">${markup}</div>`)
  // Fail the release if the landing content disappears from the initial HTML.
  assert.match(markup.replace(/<[^>]+>/g, ''), /Descubre qué partido está más cerca de tus ideas/)
  const h1s = markup.match(/<h1[\s>][\s\S]*?<\/h1>/g) ?? []
  assert.equal(h1s.length, 1, 'Expected exactly one h1')
  assert.match(h1s[0].replace(/<[^>]+>/g, ''), /¿A quién voto\?/)
  assert.match(markup, /programas/)
  assert.match(markup, /<h2[\s>]/, 'Expected the h2s of the second screen')
  assert.match(markup, /Congreso/)
  const text = markup.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, '')
  assert.match(text, /10 preguntas/)
  assert.match(text, /30 preguntas/)
  assert.match(text, /50 preguntas/)
  assert.match(html, /rel="canonical" href="https:\/\/aquepartidovotar.es\/"/)
  await writeFile('dist/index.html', html)
  const sketch = await renderSketch()
  const css = await readFile('webpage/seo-sketch.css', 'utf8')
  await mkdir('dist/boceto-seo', { recursive: true })
  await writeFile('dist/boceto-seo/index.html', `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Boceto SEO | ¿A qué partido votar?</title>
<style>${css}</style></head><body>${sketch}</body></html>`)
  console.log('Prerendered landing content and verified initial HTML.')
} finally {
  await server.close()
}
