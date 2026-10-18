// Called from infra/ before changing AWS resources.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const { AWS_ACCOUNT_ID: account, FRONTEND_AWS_REGION: frontendRegion,
  BACKEND_AWS_REGION: backendRegion, DEPLOY_STAGE: stage } = process.env
const target = JSON.parse(readFileSync('cdk.out/release-target.json', 'utf8'))
assert.deepEqual(target, { account, frontendRegion, backendRegion, stage }, 'Build target differs from deployment target; rebuild first')
const manifest = JSON.parse(readFileSync('cdk.out/manifest.json', 'utf8'))
const stacks = Object.entries(manifest.artifacts).filter(([, artifact]) => artifact.type === 'aws:cloudformation:stack')
assert.equal(stacks.length, 2, 'Expected exactly two CDK stacks')
for (const [suffix, region] of [['Frontend', frontendRegion], ['Backend', backendRegion]]) {
  const name = `Aqpv-${stage}-${suffix}`
  assert.equal(manifest.artifacts[name]?.environment, `aws://${account}/${region}`, 'Unexpected assembly environment')
}
