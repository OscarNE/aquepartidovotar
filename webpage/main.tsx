import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { App } from './App'

const root = document.getElementById('root')!
// One bundle, two pages: the test page lives under /test/ (TEST_PAGE).
const page = location.pathname.startsWith('/test/') ? 'test' : 'landing'
const app = <StrictMode><App page={page} /></StrictMode>
if (root.hasChildNodes()) {
  hydrateRoot(root, app)
} else {
  createRoot(root).render(app)
}
