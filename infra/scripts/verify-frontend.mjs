import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'

const directory = new URL('../../dist/', import.meta.url)
const index = new URL('index.html', directory)
assert.ok(statSync(index).isFile() && statSync(index).size > 0, 'Missing or empty dist/index.html')
const assets = readdirSync(new URL('assets/', directory), { withFileTypes: true })
  .filter((entry) => entry.isFile())
assert.ok(assets.some((entry) => entry.name.endsWith('.js')), 'No frontend JavaScript in dist/assets/')
for (const asset of assets) {
  assert.ok(statSync(new URL(`assets/${asset.name}`, directory)).size > 0, `Empty frontend asset: ${asset.name}`)
}
console.log(`Verified dist/index.html and ${assets.length} compiled assets`)
for (const test of ['votaciones', 'programas']) {
  const name = `data/quiz-${test}.json`
  const file = new URL(name, directory)
  const data = JSON.parse(readFileSync(file, 'utf8'))
  assert.ok(Array.isArray(data.questions) && data.questions.length > 0, `No questions in dist/${name}`)
  console.log(`Verified dist/${name}: ${data.questions.length} questions, ${statSync(file).size} bytes`)
}
