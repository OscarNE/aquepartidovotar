import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'

// Development only: the static pages (Metodología, Fuentes, the topic pages…) are built
// into dist/ by `pnpm build` and link to each other by their real addresses
// (/temas/vivienda/), not /dist/…. Without this, the dev server answers those
// with the landing (its fallback). Here it serves what dist/ has at that address, for
// anything but the pages and modules the dev server builds itself (/, /test/, sources)
// and the files in public/ (the data), which it serves itself.
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json' }

function servePrerendered() {
  return {
    name: 'serve-prerendered',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = decodeURIComponent((request.url ?? '/').split('?')[0])
        if (path === '/' || path === '/index.html' || path.startsWith('/test/') || path.startsWith('/dist/')) return next()
        const file = join('dist', path.endsWith('/') ? `${path}index.html` : path)
        if (!existsSync(file) || !statSync(file).isFile()) return next()
        // What public/ has (the test's data, /data/…) the dev server serves itself, always
        // current: dist/ keeps a copy from the last build, maybe stale or of another format.
        if (existsSync(join('public', path)) && statSync(join('public', path)).isFile()) return next()
        response.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
        response.end(readFileSync(file))
      })
    },
  }
}

export default { plugins: [servePrerendered()] }
