#!/usr/bin/env bash

set -euo pipefail
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"

cd "$project_directory"
pnpm check
node infra/scripts/verify-frontend.mjs
cd "$infra_directory"
pnpm test

context=(-c "account=$AWS_ACCOUNT_ID" -c "frontendRegion=$FRONTEND_AWS_REGION"
  -c "backendRegion=$BACKEND_AWS_REGION" -c "stage=$DEPLOY_STAGE")
if [[ -n "${AWS_WEB_ACL_ARN:-}" ]]; then
  context+=(-c "webAclArn=$AWS_WEB_ACL_ARN")
fi
pnpm synth "${context[@]}"

node --input-type=module <<'JS'
import { writeFileSync } from 'node:fs'
const { AWS_ACCOUNT_ID: account, FRONTEND_AWS_REGION: frontendRegion,
  BACKEND_AWS_REGION: backendRegion, DEPLOY_STAGE: stage } = process.env
writeFileSync('cdk.out/release-target.json', JSON.stringify({ account, frontendRegion, backendRegion, stage }) + '\n')
JS
