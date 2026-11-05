import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'

const directory = new URL('../../dist/', import.meta.url)
function requireFile(name) {
  const file = new URL(name, directory)
  assert.ok(file.href.startsWith(directory.href), `File outside dist/: ${name}`)
  assert.ok(statSync(file).isFile() && statSync(file).size > 0, `Missing or empty dist/${name}`)
  return file
}
function readJson(name) {
  return JSON.parse(readFileSync(requireFile(name), 'utf8'))
}
function verifyPage(name) {
  const file = requireFile(name)
  const html = readFileSync(file, 'utf8')
  // Check the bundle and stylesheet references at their actual nesting depth.
  for (const tag of html.matchAll(/<(?:script|link)\b[^>]*>/g)) {
    for (const match of tag[0].matchAll(/(?:src|href)="([^"]+)"/g)) {
      if (/^(?:[a-z]+:|\/\/)/i.test(match[1])) continue
      const asset = new URL(match[1].startsWith('/') ? `.${match[1]}` : match[1], match[1].startsWith('/') ? directory : file)
      asset.search = ''
      asset.hash = ''
      assert.ok(asset.href.startsWith(directory.href), `Dependency outside dist/: ${match[1]}`)
      requireFile(asset.href.slice(directory.href.length))
    }
  }
}
for (const page of ['index.html', 'test/index.html', 'metodologia/index.html', 'fuentes/index.html',
  'contacto/index.html', 'aviso-legal/index.html', 'cookies/index.html', 'privacidad/index.html', 'temas/index.html']) {
  verifyPage(page)
}
const assets = readdirSync(new URL('assets/', directory), { withFileTypes: true })
  .filter((entry) => entry.isFile())
assert.ok(assets.some((entry) => entry.name.endsWith('.js')), 'No frontend JavaScript in dist/assets/')
for (const asset of assets) {
  assert.ok(statSync(new URL(`assets/${asset.name}`, directory)).size > 0, `Empty frontend asset: ${asset.name}`)
}
console.log(`Verified dist/index.html and ${assets.length} compiled assets`)
for (const test of ['votaciones', 'programas']) {
  const name = `data/quiz-${test}.json`
  const file = requireFile(name)
  const data = readJson(name)
  assert.ok(Array.isArray(data.questions) && data.questions.length > 0, `No questions in dist/${name}`)
  console.log(`Verified dist/${name}: ${data.questions.length} questions, ${statSync(file).size} bytes`)
}
const elections = readJson('data/elecciones.json')
assert.ok(Array.isArray(elections.elections) && elections.elections.length > 0, 'No released elections')
assert.ok(elections.elections.some((election) => election.id === elections.current), 'Current election is missing')
for (const { id } of elections.elections) {
  assert.match(id, /^[a-z0-9-]+$/, 'Invalid election ID')
  const index = readJson(`data/${id}/temas.json`)
  assert.ok(Array.isArray(index.topics) && index.topics.length > 0, `No topics for ${id}`)
  for (const topic of index.topics) {
    if (!topic.page) continue
    assert.match(topic.id, /^[a-z0-9_-]+$/, 'Invalid topic ID')
    readJson(`data/${id}/temas/${topic.id}.json`)
    verifyPage(`${id}/temas/${topic.id}/index.html`)
    if (id === elections.current) verifyPage(`temas/${topic.id}/index.html`)
  }
}
console.log('Verified static pages, election/topic data and their compiled dependencies')
