import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { headThemeOf, pageDocument } from './page-document.mjs'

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
  // Each test's lengths, as its quiz file gives them (metadata.test.levels).
  for (const test of ['programas', 'votaciones']) {
    const quiz = JSON.parse(await readFile(`public/data/quiz-${test}.json`, 'utf8'))
    for (const length of quiz.metadata.test.levels) assert.match(text, new RegExp(`${length} preguntas`))
  }
  assert.match(html, /rel="canonical" href="https:\/\/votamejor.es\/"/)
  await writeFile('dist/index.html', html)
  // The test page: the same template and bundle, prerendered as the test page.
  const testMarkup = render('test')
  assert.match(testMarkup.replace(/<[^>]+>/g, ''), /Elige tu recorrido/)
  assert.equal((testMarkup.match(/<h1[\s>]/g) ?? []).length, 1, 'Expected one h1 in the test page')
  await mkdir('dist/test', { recursive: true })
  await writeFile('dist/test/index.html', template
    .replace(placeholder, () => `<div id="root">${testMarkup}</div>`)
    .replace(/<title>[^<]*<\/title>/, '<title>Haz el test | ¿A qué partido votar?</title>')
    .replaceAll('https://votamejor.es/"', 'https://votamejor.es/test/"'))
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
  // page is painted, so a static page is never white with the dark theme (page-document.mjs).
  const headTheme = headThemeOf(template)
  // Topic pages (from the pipeline's release): indexable only where the data says so,
  // with their canonical. The stylesheet's path goes up as many folders as they are deep.
  // The app's module script, for the pages that need it (a topic page's tests).
  const SCRIPT = template.match(/<script type="module"[^>]*><\/script>/)?.[0]
  assert.ok(SCRIPT, 'Expected the app script in the template')
  // The landing and the test page carry no robots meta: indexed.
  const indexed = ['', 'test/']
  for (const page of [...await renderPages(), ...await renderTopicPages()]) {
    if (page.indexable) indexed.push(`${page.dir}/`)
    assert.equal((page.markup.match(/<h1[\s>]/g) ?? []).length, 1, `Expected one h1 in ${page.dir}`)
    await mkdir(`dist/${page.dir}`, { recursive: true })
    const up = '../'.repeat(page.dir.split('/').length)
    const assets = styles.map((link) => link.replace('href="../assets/', `href="${up}assets/`)).join('\n')
      + (page.script ? `\n${SCRIPT.replace('src="/assets/', `src="${up}assets/`)}` : '')
    await writeFile(`dist/${page.dir}/index.html`, pageDocument(page, { headTheme, assets }))
  }
  // What search engines may index, from the pages just written: the sitemap lists only
  // indexed, canonical addresses, and robots.txt points to it (docs/seo-architecture.md).
  const { SITE } = await server.ssrLoadModule('/webpage/site.ts')
  assert.ok(indexed.some((dir) => dir.startsWith('temas/')), 'Expected indexed topic pages')
  await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexed.map((dir) => `  <url><loc>${SITE}/${dir}</loc></url>`).join('\n')}
</urlset>
`)
  await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`)
  // The legal data are placeholders until someone fills them in: say so on every build.
  const { LEGAL, PLACEHOLDER } = await server.ssrLoadModule('/webpage/legal.ts')
  const pending = Object.entries(LEGAL).filter(([, value]) => PLACEHOLDER.test(value)).map(([key]) => key)
  if (pending.length) console.warn(`Aviso: datos legales de prueba sin sustituir (webpage/legal.ts): ${pending.join(', ')}.`)
  console.log('Prerendered landing content and verified initial HTML.')
} finally {
  await server.close()
}
