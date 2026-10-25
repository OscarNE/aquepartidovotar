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
  const { render, renderSketch, renderPages, renderTopicPages } = await server.ssrLoadModule('/webpage/prerender.tsx')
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
  assert.match(text, /20 preguntas/)
  assert.match(text, /50 preguntas/)
  assert.match(html, /rel="canonical" href="https:\/\/aquepartidovotar.es\/"/)
  await writeFile('dist/index.html', html)
  // The test page: the same template and bundle, prerendered as the test page.
  const testMarkup = render('test')
  assert.match(testMarkup.replace(/<[^>]+>/g, ''), /Elige tu recorrido/)
  assert.equal((testMarkup.match(/<h1[\s>]/g) ?? []).length, 1, 'Expected one h1 in the test page')
  await mkdir('dist/test', { recursive: true })
  await writeFile('dist/test/index.html', template
    .replace(placeholder, () => `<div id="root">${testMarkup}</div>`)
    .replace(/<title>[^<]*<\/title>/, '<title>Haz el test | ¿A qué partido votar?</title>')
    .replaceAll('https://aquepartidovotar.es/"', 'https://aquepartidovotar.es/test/"'))
  const sketch = await renderSketch()
  const css = await readFile('webpage/seo-sketch.css', 'utf8')
  await mkdir('dist/boceto-seo', { recursive: true })
  await writeFile('dist/boceto-seo/index.html', `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Boceto SEO | ¿A qué partido votar?</title>
<style>${css}</style></head><body>${sketch}</body></html>`)
  // The other pages: static HTML with the site's stylesheet and only the theme script. Drafts until
  // reviewed (the legal ones still carry placeholder data), so not indexed yet.
  // Relative, so it also works from dist/ on the dev server.
  const styles = (template.match(/<link rel="stylesheet"[^>]*>/g) ?? []).map((link) => link.replace('href="/assets/', 'href="../assets/'))
  assert.ok(styles.length, 'Expected the stylesheet link in the template')
  // The theme the visitor chose on the landing (or their system's), applied before the
  // page is painted, so a static page is never white with the dark theme.
  // The page's background from the head (the template's own snippet, index.html), the
  // page's root once it is parsed.
  const HEAD_THEME = template.match(/<style>html\[data-theme="dark"\][\s\S]*?<\/script>/)?.[0]
  assert.ok(HEAD_THEME, 'Expected the theme snippet in the template head')
  // The root's theme from its very first child, before anything inside it is parsed
  // (these pages are not hydrated, so the extra script costs nothing).
  const THEME = `<script>document.currentScript.parentElement.dataset.theme=document.documentElement.dataset.theme||'light'</script>`
  const withTheme = (markup) => markup.replace(/<div class="landing[^"]*"[^>]*>/, (open) => open + THEME)
  // Topic pages (from the pipeline's release): indexable only where the data says so,
  // with their canonical. The stylesheet's path goes up as many folders as they are deep.
  // The app's module script, for the pages that need it (a topic page's tests).
  const SCRIPT = template.match(/<script type="module"[^>]*><\/script>/)?.[0]
  assert.ok(SCRIPT, 'Expected the app script in the template')
  const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
  for (const page of [...await renderPages(), ...await renderTopicPages()]) {
    assert.equal((page.markup.match(/<h1[\s>]/g) ?? []).length, 1, `Expected one h1 in ${page.dir}`)
    await mkdir(`dist/${page.dir}`, { recursive: true })
    const up = '../'.repeat(page.dir.split('/').length)
    await writeFile(`dist/${page.dir}/index.html`, `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="${page.indexable ? 'index, follow' : 'noindex, nofollow'}"><title>${escape(page.title)} | ¿A qué partido votar?</title>
<meta name="description" content="${escape(page.description)}">${page.canonical ? `\n<link rel="canonical" href="${page.canonical}">` : ''}
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<meta name="theme-color" content="#ffffff">
${HEAD_THEME}
${styles.map((link) => link.replace('href="../assets/', `href="${up}assets/`)).join('\n')}${page.script ? `\n${SCRIPT.replace('src="/assets/', `src="${up}assets/`)}` : ''}</head><body>${withTheme(page.markup)}</body></html>`)
  }
  // The legal data are placeholders until someone fills them in: say so on every build.
  const { LEGAL, PLACEHOLDER } = await server.ssrLoadModule('/webpage/legal.ts')
  const pending = Object.entries(LEGAL).filter(([, value]) => PLACEHOLDER.test(value)).map(([key]) => key)
  if (pending.length) console.warn(`Aviso: datos legales de prueba sin sustituir (webpage/legal.ts): ${pending.join(', ')}.`)
  console.log('Prerendered landing content and verified initial HTML.')
} finally {
  await server.close()
}
