import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { headThemeOf, pageDocument } from './scripts/page-document.mjs'

// Development only. The static pages (Metodología, Fuentes, the topic pages…) are built
// into dist/ by `pnpm build` (prerender.mjs); here they are rendered on each request from
// the current sources and data, by the same functions and template, at the same clean
// addresses as the published site (/metodologia/, /temas/vivienda/): what you see while
// working is what gets published, never an old build. The styles and the app's script
// come from the sources (the dev server's), the rest as published (page-document.mjs).
function renderStaticPages() {
  return {
    name: 'render-static-pages',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        try {
          const path = decodeURIComponent((request.url ?? '/').split('?')[0])
          // A folder's address, or its index.html; /dist/… as the dev links once were.
          const dir = path.replace(/^\/(dist\/)?/, '').replace(/(^|\/)index\.html$/, '$1').replace(/\/$/, '')
          if (!dir || dir === 'test' || !(path.endsWith('/') || path.endsWith('/index.html'))) return next()
          const { renderPages, renderTopicPages } = await server.ssrLoadModule('/webpage/prerender.tsx')
          const page = [...await renderPages(), ...await renderTopicPages()].find((each) => each.dir === dir)
          if (!page) return next()
          const assets = '<link rel="stylesheet" href="/webpage/styles.css">\n<link rel="stylesheet" href="/webpage/landing.css">'
            + (page.script ? '\n<script type="module" src="/webpage/main.tsx"></script>' : '')
          const html = pageDocument(page, { headTheme: headThemeOf(readFileSync('index.html', 'utf8')), assets })
          response.setHeader('Content-Type', 'text/html')
          response.end(await server.transformIndexHtml(path, html))
        } catch (error) {
          next(error)
        }
      })
    },
  }
}

// The rest of what only a build makes (the SEO sketch, /boceto-seo/), from dist/ as it was
// last built; never what public/ has (the test's data), which the dev server serves itself.
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json' }

function serveBuilt() {
  return {
    name: 'serve-built',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = decodeURIComponent((request.url ?? '/').split('?')[0])
        if (path === '/' || path === '/index.html' || path.startsWith('/test/') || path.startsWith('/dist/')) return next()
        const file = join('dist', path.endsWith('/') ? `${path}index.html` : path)
        if (!existsSync(file) || !statSync(file).isFile()) return next()
        if (existsSync(join('public', path)) && statSync(join('public', path)).isFile()) return next()
        response.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
        response.end(readFileSync(file))
      })
    },
  }
}

// The lengths each test offers (metadata.test.levels in its quiz file, from `aqpv release`:
// one question per topic, then 50), for the landing and the test page, which show them
// without downloading the files: `import QUIZ_LEVELS from 'virtual:quiz-levels'`. Read
// again when a file changes.
function quizLevels() {
  const id = 'virtual:quiz-levels'
  return {
    name: 'quiz-levels',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(resolved) {
      if (resolved !== `\0${id}`) return
      const levels = {}
      for (const test of ['programas', 'votaciones']) {
        const file = fileURLToPath(new URL(`public/data/quiz-${test}.json`, import.meta.url))
        this.addWatchFile(file)
        levels[test] = JSON.parse(readFileSync(file, 'utf8')).metadata.test.levels
      }
      return `export default ${JSON.stringify(levels)}`
    },
  }
}

export default { plugins: [quizLevels(), renderStaticPages(), serveBuilt()] }
