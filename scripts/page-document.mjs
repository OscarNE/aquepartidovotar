// A static page's whole HTML (Metodología, Fuentes, the topic pages…), the same for the
// published site (prerender.mjs, from the built template) and the dev server
// (vite.config.js, from the sources): only what loads the styles and the script differs.
// `page`: renderPages()/renderTopicPages()'s (webpage/prerender.tsx). `headTheme`: the
// template's snippet that paints the theme before anything (index.html). `assets`: the
// stylesheet links and, for the pages that need it, the app's script.

// The root's theme from its very first child, before anything inside it is parsed
// (these pages are not hydrated, so the extra script costs nothing).
const THEME = `<script>document.currentScript.parentElement.dataset.theme=document.documentElement.dataset.theme||'light'</script>`
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

export function pageDocument(page, { headTheme, assets }) {
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="${page.indexable ? 'index, follow' : 'noindex, nofollow'}"><title>${escape(page.title)} | ¿A qué partido votar?</title>
<meta name="description" content="${escape(page.description)}">${page.canonical ? `\n<link rel="canonical" href="${page.canonical}">` : ''}
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<meta name="theme-color" content="#ffffff">
${headTheme}
${assets}</head><body>${page.markup.replace(/<div class="landing[^"]*"[^>]*>/, (open) => open + THEME)}</body></html>`
}

// The theme snippet of a template (index.html, built or not).
export function headThemeOf(template) {
  const snippet = template.match(/<style>html\[data-theme="dark"\][\s\S]*?<\/script>/)?.[0]
  if (!snippet) throw new Error('Expected the theme snippet in the template head')
  return snippet
}
