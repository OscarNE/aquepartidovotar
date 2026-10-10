import { readFile } from 'node:fs/promises'

const dataUrl = new URL('../public/data/quiz.json', import.meta.url)
const data = JSON.parse(await readFile(dataUrl, 'utf8'))

const fail = (message) => {
  throw new Error(`Invalid quiz data: ${message}`)
}

const requireUniqueIds = (items, label) => {
  const ids = items.map((item) => item.id)
  if (ids.some((id) => typeof id !== 'string' || id.length === 0)) {
    fail(`every ${label} must have a non-empty string id`)
  }
  if (new Set(ids).size !== ids.length) fail(`${label} ids must be unique`)
}

if (!Array.isArray(data.parties) || data.parties.length < 2) {
  fail('parties must contain at least two entries')
}
if (!Array.isArray(data.questions) || data.questions.length === 0) {
  fail('questions must contain at least one entry')
}
if (!Number.isFinite(data.scoring?.minEffect) || !Number.isFinite(data.scoring?.maxEffect)) {
  fail('scoring.minEffect and scoring.maxEffect must be numbers')
}

requireUniqueIds(data.parties, 'party')
requireUniqueIds(data.questions, 'question')

const partyIds = new Set(data.parties.map((party) => party.id))

for (const question of data.questions) {
  if (!Array.isArray(question.answers) || question.answers.length < 2) {
    fail(`question "${question.id}" must have at least two answers`)
  }
  requireUniqueIds(question.answers, `answer in question "${question.id}"`)

  for (const answer of question.answers) {
    if (!answer.effects || typeof answer.effects !== 'object' || Array.isArray(answer.effects)) {
      fail(`answer "${answer.id}" must have an effects object`)
    }

    for (const [partyId, effect] of Object.entries(answer.effects)) {
      if (!partyIds.has(partyId)) {
        fail(`answer "${answer.id}" references unknown party "${partyId}"`)
      }
      if (!Number.isFinite(effect)) {
        fail(`effect for party "${partyId}" in answer "${answer.id}" must be a number`)
      }
      if (effect < data.scoring.minEffect || effect > data.scoring.maxEffect) {
        fail(`effect ${effect} in answer "${answer.id}" is outside the configured range`)
      }
    }
  }
}

console.log(`Quiz data valid: ${data.parties.length} parties, ${data.questions.length} questions`)
