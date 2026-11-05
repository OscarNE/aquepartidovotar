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
  validateSources(partyIds)
  const currentIds = validateCurrents()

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
      if (currentIds) validateCurrentEffects(answer, currentIds)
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
    for (const id of entry.sources) {
      if (!Object.hasOwn(data.sources, id)) fail(`${where} cites unknown source "${id}"`)
    }
  }
}

function validateSources(partyIds) {
  if (!data.sources || typeof data.sources !== 'object' || Array.isArray(data.sources)) {
    fail('sources must be an object keyed by source id')
  }
  for (const [id, source] of Object.entries(data.sources)) {
    const where = `source "${id}"`
    if (!['vote', 'program', 'principles', 'statement', 'other'].includes(source?.type)) {
      fail(`${where} has an unknown type`)
    }
    if (typeof source.title !== 'string' || typeof source.url !== 'string') {
      fail(`${where} has no title or url`)
    }
    for (const key of ['date', 'meaning', 'quote', 'quoteUrl']) {
      if (source[key] !== undefined && typeof source[key] !== 'string') fail(`${where}: ${key} must be a string`)
    }
    if (source.quoteUrl !== undefined && source.quote === undefined) fail(`${where} has a quoteUrl without quote`)
    if (source.votes !== undefined) {
      if (source.type !== 'vote') fail(`${where}: only votes have votes`)
      for (const [partyId, vote] of Object.entries(source.votes)) {
        if (!partyIds.has(partyId)) fail(`${where} has a vote of unknown party "${partyId}"`)
        if (!['yes', 'no', 'abstain'].includes(vote)) fail(`${where}: vote of "${partyId}" is not yes/no/abstain`)
      }
    }
  }
}

// Optional parallel profile: ideological currents, scored on the same answers.
function validateCurrents() {
  if (data.currents === undefined) return null
  if (!Array.isArray(data.currents) || data.currents.length === 0) fail('currents must be a non-empty list')
  requireUniqueIds(data.currents, 'current')
  for (const current of data.currents) {
    if (typeof current.name !== 'string' || typeof current.shortName !== 'string') {
      fail(`current "${current.id}" needs name and shortName`)
    }
    if (typeof current.document?.title !== 'string' || typeof current.document?.url !== 'string') {
      fail(`current "${current.id}" needs document.title and document.url`)
    }
  }
  return new Set(data.currents.map((current) => current.id))
}

function validateCurrentEffects(answer, currentIds) {
  const effects = answer.currentEffects
  if (!effects || typeof effects !== 'object') fail(`answer "${answer.id}" must have currentEffects`)
  for (const id of currentIds) {
    const effect = effects[id]
    if (!Number.isInteger(effect) || effect < data.scoring.minEffect || effect > data.scoring.maxEffect) {
      fail(`answer "${answer.id}": currentEffects["${id}"] must be an integer in range`)
    }
  }
  for (const [id, entry] of Object.entries(answer.currentEvidence ?? {})) {
    const where = `currentEvidence["${id}"] in answer "${answer.id}"`
    if (!currentIds.has(id)) fail(`${where} references an unknown current`)
    if (!['explicit', 'deduced'].includes(entry?.level)) fail(`${where} must have level explicit or deduced`)
    if (typeof entry.reasoning !== 'string') fail(`${where} must have reasoning`)
    if (!Array.isArray(entry.sources) || entry.sources.length === 0) fail(`${where} needs sources`)
    for (const sid of entry.sources) {
      if (!Object.hasOwn(data.sources, sid)) fail(`${where} cites unknown source "${sid}"`)
    }
  }
}
