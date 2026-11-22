import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

function deployFixture(overrides: NodeJS.ProcessEnv = {}, targetAccount = '123456789012', component = 'frontend', phase = 'both') {
  const directory = mkdtempSync(join(tmpdir(), 'aqpv-deployment-'))
  try {
    const infra = join(directory, 'infra')
    mkdirSync(join(infra, 'cdk.out'), { recursive: true })
    mkdirSync(join(directory, 'dist/assets'), { recursive: true })
    mkdirSync(join(directory, 'dist/data'), { recursive: true })
    mkdirSync(join(directory, 'bin'))
    cpSync(resolve(__dirname, '../../scripts'), join(infra, 'scripts'), { recursive: true })
    writeFileSync(join(directory, 'dist/index.html'), '<title>Test</title>')
    writeFileSync(join(directory, 'dist/assets/app.hash.js'), 'export {}')
    for (const test of ['votaciones', 'programas']) {
      writeFileSync(join(directory, `dist/data/quiz-${test}.json`), JSON.stringify({ questions: [{}] }))
    }
    for (const page of ['test', 'metodologia', 'fuentes', 'contacto', 'aviso-legal', 'cookies', 'privacidad', 'temas',
      'temas/vivienda', 'generales-2026/temas/vivienda']) {
      mkdirSync(join(directory, 'dist', page), { recursive: true })
      writeFileSync(join(directory, 'dist', page, 'index.html'), '<title>Page</title><script src="/assets/app.hash.js"></script>')
    }
    mkdirSync(join(directory, 'dist/data/generales-2026/temas'), { recursive: true })
    writeFileSync(join(directory, 'dist/data/elecciones.json'), JSON.stringify({
      current: 'generales-2026', elections: [{ id: 'generales-2026' }],
    }))
    writeFileSync(join(directory, 'dist/data/generales-2026/temas.json'), JSON.stringify({
      topics: [{ id: 'vivienda', page: true }, { id: 'sanidad', page: false }],
    }))
    writeFileSync(join(directory, 'dist/data/generales-2026/temas/vivienda.json'), '{}')
    if (overrides.MOCK_MISSING_TOPIC_DATA) rmSync(join(directory, 'dist/data/generales-2026/temas/vivienda.json'))
    if (overrides.MOCK_MISSING_TOPIC_PAGE) rmSync(join(directory, 'dist/temas/vivienda/index.html'))
    if (overrides.MOCK_MISSING_ELECTION_PAGE) rmSync(join(directory, 'dist/generales-2026/temas/vivienda/index.html'))
    if (overrides.MOCK_BROKEN_PAGE_ASSET) writeFileSync(join(directory, 'dist/metodologia/index.html'), '<script src="../assets/missing.js"></script>')
    if (overrides.MOCK_MISSING_DATA) rmSync(join(directory, 'dist/data/quiz-programas.json'))
    if (overrides.MOCK_MISSING_DIST) rmSync(join(directory, 'dist'), { recursive: true })
    writeFileSync(join(infra, 'cdk.out/release-target.json'), JSON.stringify({
      account: targetAccount, frontendRegion: 'us-east-1', backendRegion: 'eu-west-1', stage: 'prod',
    }))
    writeFileSync(join(infra, 'cdk.out/manifest.json'), JSON.stringify({
      artifacts: Object.fromEntries(['Frontend', 'Backend'].map((name) => [
        `Aqpv-prod-${name}`, {
          type: 'aws:cloudformation:stack',
          environment: `aws://123456789012/${name === 'Frontend' ? 'us-east-1' : 'eu-west-1'}`,
        },
      ])),
    }))
    const outputs = join(directory, 'mock-outputs.json')
    writeFileSync(outputs, JSON.stringify({
      'Aqpv-prod-Frontend': {
        SiteBucketName: overrides.MOCK_MISSING_BUCKET ? undefined : 'test-site-bucket',
        DistributionId: 'E123EXAMPLE',
      },
    }))
    writeFileSync(join(directory, 'bin/pnpm'), `#!/usr/bin/env bash
set -euo pipefail
printf 'pnpm:%s region=%s\\n' "$*" "$AWS_REGION" >> "$COMMAND_LOG"
if [[ "\${MOCK_CDK_FAIL:-}" == 1 ]]; then exit 1; fi
cp "$MOCK_OUTPUTS" "cdk.out/$DEPLOY_COMPONENT-outputs.json"
`, { mode: 0o755 })
    writeFileSync(join(directory, 'bin/aws'), `#!/usr/bin/env bash
set -euo pipefail
printf 'aws:%s\\n' "$*" >> "$COMMAND_LOG"
case "$1 $2" in
  'sts get-caller-identity') echo "\${MOCK_ACCOUNT:-123456789012}" ;;
  'cloudfront create-invalidation') echo 'I123EXAMPLE' ;;
  's3 sync')
    if [[ "\${MOCK_UPLOAD_FAIL:-}" == 1 ]]; then exit 1; fi
    if [[ "\${MOCK_DATA_UPLOAD_FAIL:-}" == 1 && "$*" == *"--exclude *.html"* ]]; then exit 1; fi ;;
esac
`, { mode: 0o755 })
    const log = join(directory, 'commands.log')
    writeFileSync(log, '')
    const options = {
      env: {
        ...process.env,
        AWS_ACCOUNT_ID: '123456789012', FRONTEND_AWS_REGION: 'us-east-1',
        BACKEND_AWS_REGION: 'eu-west-1', DEPLOY_STAGE: 'prod',
        PATH: `${join(directory, 'bin')}:${process.env.PATH}`,
        COMMAND_LOG: log, MOCK_OUTPUTS: outputs, ...overrides,
      },
      encoding: 'utf8' as const,
    }
    let result = spawnSync('bash', [join(infra, 'scripts/deploy.sh'), component], options)
    if (result.status === 0 && component === 'frontend' && phase === 'both') {
      result = spawnSync('bash', [join(infra, 'scripts/publish-frontend.sh')], options)
    }
    return { status: result.status, log: readFileSync(log, 'utf8'), stderr: result.stderr }
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

test('deployment uses the built assembly, publishes HTML last and waits for invalidation', () => {
  const result = deployFixture()
  assert.equal(result.status, 0, result.stderr)
  const commands = result.log.trim().split('\n')
  assert.match(commands[0] ?? '', /^aws:sts get-caller-identity/)
  assert.match(commands[1] ?? '', /^pnpm:exec cdk --app cdk.out deploy Aqpv-prod-Frontend /)
  assert.match(commands[1] ?? '', /region=us-east-1$/)
  assert.doesNotMatch(result.log, /--all|Aqpv-prod-Backend/)
  assert.match(commands[2] ?? '', /^aws:sts get-caller-identity/)
  assert.match(commands[3] ?? '', /s3 sync .*dist\/assets\/ s3:\/\/test-site-bucket\/assets\//)
  assert.match(commands[4] ?? '', /--exclude assets\/\* --exclude \*\.html/)
  assert.match(commands[5] ?? '', /s3 sync .*--exclude \* --include \*\.html --exclude index.html .*--content-type text\/html/)
  assert.match(commands[6] ?? '', /s3 cp .*index.html s3:\/\/test-site-bucket\/index.html/)
  assert.match(commands[7] ?? '', /cloudfront create-invalidation/)
  assert.match(commands[8] ?? '', /cloudfront wait invalidation-completed/)
  assert.doesNotMatch(result.log, /--delete/)
})

test('deployment stops before AWS access when build and deploy destinations differ', () => {
  const result = deployFixture({}, '999999999999')
  assert.notEqual(result.status, 0)
  assert.equal(result.log, '')
})

test('deployment stops before CDK when credentials belong to another account', () => {
  const result = deployFixture({ MOCK_ACCOUNT: '999999999999' })
  assert.notEqual(result.status, 0)
  assert.doesNotMatch(result.log, /pnpm:|s3 |cloudfront /)
})

test('failed CDK deployment never publishes frontend files', () => {
  const result = deployFixture({ MOCK_CDK_FAIL: '1' })
  assert.notEqual(result.status, 0)
  assert.doesNotMatch(result.log, /s3 |cloudfront /)
})

test('failed asset upload never replaces the entrypoint or invalidates CloudFront', () => {
  const result = deployFixture({ MOCK_UPLOAD_FAIL: '1' })
  assert.notEqual(result.status, 0)
  assert.doesNotMatch(result.log, /s3 cp |cloudfront /)
})

test('missing CDK output stops publication', () => {
  const result = deployFixture({ MOCK_MISSING_BUCKET: '1' })
  assert.notEqual(result.status, 0)
  assert.doesNotMatch(result.log, /s3 |cloudfront /)
})

test('backend deployment targets Ireland and never uploads frontend artifacts', () => {
  const result = deployFixture({}, '123456789012', 'backend')
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.log, /deploy Aqpv-prod-Backend .*region=eu-west-1/)
  assert.doesNotMatch(result.log, /--all|Aqpv-prod-Frontend|s3 |cloudfront /)
})

test('deployment rejects a region override that differs from the build', () => {
  const result = deployFixture({ FRONTEND_AWS_REGION: 'eu-south-2' })
  assert.notEqual(result.status, 0)
  assert.equal(result.log, '')
})

test('the frontend infrastructure step never uploads files, even without dist', () => {
  const result = deployFixture({ MOCK_MISSING_DIST: '1' }, '123456789012', 'frontend', 'deploy')
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.log, /deploy Aqpv-prod-Frontend /)
  assert.doesNotMatch(result.log, /s3 |cloudfront /)
})

test('publication refuses incomplete question artifacts before uploading', () => {
  const result = deployFixture({ MOCK_MISSING_DATA: '1' })
  assert.notEqual(result.status, 0)
  assert.doesNotMatch(result.log, /s3 |cloudfront /)
})

test('failed data upload never publishes any HTML page', () => {
  const result = deployFixture({ MOCK_DATA_UPLOAD_FAIL: '1' })
  assert.notEqual(result.status, 0)
  assert.doesNotMatch(result.log, /--include \*\.html|s3 cp |cloudfront /)
})

for (const missing of ['MOCK_MISSING_TOPIC_DATA', 'MOCK_MISSING_TOPIC_PAGE', 'MOCK_MISSING_ELECTION_PAGE', 'MOCK_BROKEN_PAGE_ASSET']) {
  test(`publication rejects incomplete static pages before uploading: ${missing}`, () => {
    const result = deployFixture({ [missing]: '1' })
    assert.notEqual(result.status, 0)
    assert.doesNotMatch(result.log, /s3 |cloudfront /)
  })
}
