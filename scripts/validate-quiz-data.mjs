import { readdir, readFile } from 'node:fs/promises'

// One file per test, written by `aqpv release`; the UI knows these ids.
const TESTS = ['votaciones', 'programas']
const dataDir = new URL('../public/data/', import.meta.url)

let file = ''
let data

const fail = (message) => {
  throw new Error(`Invalid quiz data in ${file}: ${message}`)
}

const requireUniqueIds = (items, label) => {
  const ids = items.map((item) => item.id)
  if (ids.some((id) => typeof id !== 'string' || id.length === 0)) {
    fail(`every ${label} must have a non-empty string id`)
  }
  if (new Set(ids).size !== ids.length) fail(`${label} ids must be unique`)
}

const files = (await readdir(dataDir)).filter((name) => /^quiz-.+\.json$/.test(name))
for (const test of TESTS) {
  if (!files.includes(`quiz-${test}.json`)) {
    throw new Error(`Missing public/data/quiz-${test}.json`)
  }
}

for (file of files) {
  data = JSON.parse(await readFile(new URL(file, dataDir), 'utf8'))
  validateQuiz()
  console.log(`${file} valid: ${data.parties.length} parties, ${data.questions.length} questions`)
}

function validateQuiz() {
  const test = data.metadata?.test
  if (`quiz-${test?.id}.json` !== file) fail('metadata.test.id must match the file name')
  if (!Array.isArray(test.levels) || test.levels.length === 0) fail('metadata.test.levels must be a list')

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

      if (answer.evidence !== undefined) validateEvidence(answer, partyIds)
    }
  }

  let previousLevel = -Infinity
  for (const question of data.questions) {
    if (!test.levels.includes(question.level)) {
      fail(`question "${question.id}" has a level outside metadata.test.levels`)
    }
    if (question.level < previousLevel) fail(`question "${question.id}" is out of level order`)
    previousLevel = question.level
  }
}

function validateEvidence(answer, partyIds) {
  if (!answer.evidence || typeof answer.evidence !== 'object' || Array.isArray(answer.evidence)) {
    fail(`answer "${answer.id}" evidence must be an object`)
  }
  for (const [partyId, entry] of Object.entries(answer.evidence)) {
    const where = `evidence for party "${partyId}" in answer "${answer.id}"`
    if (!partyIds.has(partyId)) fail(`${where} references an unknown party`)
    if (!['documented', 'estimated'].includes(entry?.confidence)) {
      fail(`${where} must have confidence "documented" or "estimated"`)
    }
    if (!Array.isArray(entry.sources)) fail(`${where} must have a sources array`)
    if (entry.confidence === 'documented' && entry.sources.length === 0) {
      fail(`${where} is documented but has no sources`)
    }
    for (const source of entry.sources) {
      if (!['vote', 'program', 'statement', 'other'].includes(source?.type)) {
        fail(`${where} has a source with an unknown type`)
      }
      if (typeof source.title !== 'string' || typeof source.url !== 'string') {
        fail(`${where} has a source without title or url`)
      }
    }
  }
}
