#!/usr/bin/env bash

set -euo pipefail
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"

export DEPLOY_COMPONENT="${1:-frontend}"
case "$DEPLOY_COMPONENT" in
  frontend) stack_component=Frontend; export AWS_REGION="$FRONTEND_AWS_REGION" ;;
  backend) stack_component=Backend; export AWS_REGION="$BACKEND_AWS_REGION" ;;
  *) echo 'Usage: deploy.sh [frontend|backend]' >&2; exit 1 ;;
esac
export AWS_DEFAULT_REGION="$AWS_REGION"

command -v aws >/dev/null
cd "$infra_directory"

# Reject missing artifacts and a cloud assembly built for a different destination.
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
const { AWS_ACCOUNT_ID: account, FRONTEND_AWS_REGION: frontendRegion,
  BACKEND_AWS_REGION: backendRegion, DEPLOY_STAGE: stage, DEPLOY_COMPONENT: component } = process.env
const target = JSON.parse(readFileSync('cdk.out/release-target.json', 'utf8'))
assert.deepEqual(target, { account, frontendRegion, backendRegion, stage }, 'Build target differs from deployment target; rebuild first')
const manifest = JSON.parse(readFileSync('cdk.out/manifest.json', 'utf8'))
const stacks = Object.entries(manifest.artifacts).filter(([, artifact]) => artifact.type === 'aws:cloudformation:stack')
assert.equal(stacks.length, 2, 'Expected exactly two CDK stacks')
for (const [suffix, region] of [['Frontend', frontendRegion], ['Backend', backendRegion]]) {
  const name = `Aqpv-${stage}-${suffix}`
  assert.equal(manifest.artifacts[name]?.environment, `aws://${account}/${region}`, 'Unexpected assembly environment')
}
if (component === 'frontend') {
  assert.ok(statSync('../dist/index.html').isFile(), 'Frontend artifact is missing')
  assert.ok(statSync('../dist/assets').isDirectory(), 'Frontend assets are missing')
}
JS

actual_account="$(aws sts get-caller-identity --query Account --output text)"
if [[ "$actual_account" != "$AWS_ACCOUNT_ID" ]]; then
  echo 'AWS credentials belong to a different account; deployment stopped' >&2
  exit 1
fi

# Deploy the already synthesized assembly. Do not rebuild or re-synthesize here.
pnpm exec cdk --app cdk.out deploy "Aqpv-$DEPLOY_STAGE-$stack_component" \
  --require-approval never --outputs-file "cdk.out/$DEPLOY_COMPONENT-outputs.json"

if [[ "$DEPLOY_COMPONENT" == backend ]]; then
  echo 'Backend foundation deployed; consumer remains TODO and collection remains disabled'
  exit 0
fi

mapfile -t frontend_outputs < <(node --input-type=module <<'JS'
import { readFileSync } from 'node:fs'
const outputs = JSON.parse(readFileSync('cdk.out/frontend-outputs.json', 'utf8'))
const frontend = outputs[`Aqpv-${process.env.DEPLOY_STAGE}-Frontend`]
if (!frontend || typeof frontend.SiteBucketName !== 'string' || typeof frontend.DistributionId !== 'string' ||
    !/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(frontend.SiteBucketName) ||
    !/^[A-Z0-9]+$/.test(frontend.DistributionId)) {
  throw new Error('Missing or invalid frontend stack outputs')
}
console.log(frontend.SiteBucketName)
console.log(frontend.DistributionId)
JS
)
if [[ "${#frontend_outputs[@]}" != 2 ]]; then
  echo 'Cannot publish without validated frontend stack outputs' >&2
  exit 1
fi
site_bucket="${frontend_outputs[0]}"
distribution_id="${frontend_outputs[1]}"

# Publish dependencies before the HTML entrypoint; retain old hashed assets.
aws s3 sync "$project_directory/dist/assets/" "s3://$site_bucket/assets/" \
  --cache-control 'public,max-age=31536000,immutable' --only-show-errors
aws s3 sync "$project_directory/dist/" "s3://$site_bucket/" \
  --exclude 'assets/*' --exclude 'index.html' \
  --cache-control 'public,max-age=0,must-revalidate' --only-show-errors
aws s3 cp "$project_directory/dist/index.html" "s3://$site_bucket/index.html" \
  --content-type 'text/html' --cache-control 'public,max-age=0,must-revalidate' --only-show-errors

invalidation_id="$(aws cloudfront create-invalidation --distribution-id "$distribution_id" \
  --paths '/*' --query Invalidation.Id --output text)"
aws cloudfront wait invalidation-completed --distribution-id "$distribution_id" --id "$invalidation_id"
echo 'CDK deployment and frontend publication completed'
