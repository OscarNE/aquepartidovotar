import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { App } from './App'

export function render() {
  return renderToString(<StrictMode><App /></StrictMode>)
}

export async function renderSketch() {
  const { SeoSketch } = await import('./SeoSketch')
  return renderToString(<SeoSketch />)
}
