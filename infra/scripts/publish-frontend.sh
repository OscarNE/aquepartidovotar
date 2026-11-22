#!/usr/bin/env bash

set -euo pipefail
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"
export AWS_REGION="$FRONTEND_AWS_REGION"
export AWS_DEFAULT_REGION="$AWS_REGION"
command -v aws >/dev/null
cd "$infra_directory"

node scripts/verify-frontend.mjs
node scripts/verify-release.mjs
actual_account="$(aws sts get-caller-identity --query Account --output text)"
if [[ "$actual_account" != "$AWS_ACCOUNT_ID" ]]; then
  echo 'AWS credentials belong to a different account; publication stopped' >&2
  exit 1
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

echo "Uploading frontend artifacts to s3://$site_bucket in $AWS_REGION"
# Publish dependencies before any HTML page; retain old hashed assets.
aws s3 sync "$project_directory/dist/assets/" "s3://$site_bucket/assets/" \
  --cache-control 'public,max-age=31536000,immutable' --only-show-errors
aws s3 sync "$project_directory/dist/" "s3://$site_bucket/" \
  --exclude 'assets/*' --exclude '*.html' \
  --cache-control 'public,max-age=0,must-revalidate' --only-show-errors
aws s3 sync "$project_directory/dist/" "s3://$site_bucket/" \
  --exclude '*' --include '*.html' --exclude 'index.html' \
  --content-type 'text/html' --cache-control 'public,max-age=0,must-revalidate' --only-show-errors
aws s3 cp "$project_directory/dist/index.html" "s3://$site_bucket/index.html" \
  --content-type 'text/html' --cache-control 'public,max-age=0,must-revalidate' --only-show-errors

invalidation_id="$(aws cloudfront create-invalidation --distribution-id "$distribution_id" \
  --paths '/*' --query Invalidation.Id --output text)"
aws cloudfront wait invalidation-completed --distribution-id "$distribution_id" --id "$invalidation_id"
echo "Frontend published to s3://$site_bucket; CloudFront invalidation completed"
