#!/usr/bin/env bash

set -euo pipefail
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"

cd "$project_directory"
pnpm check
cd "$infra_directory"
pnpm test

context=(-c "account=$AWS_ACCOUNT_ID" -c "region=$AWS_REGION" -c "stage=$DEPLOY_STAGE")
if [[ -n "${AWS_WEB_ACL_ARN:-}" ]]; then
  context+=(-c "webAclArn=$AWS_WEB_ACL_ARN")
fi
pnpm synth "${context[@]}"

node --input-type=module <<'JS'
import { writeFileSync } from 'node:fs'
const { AWS_ACCOUNT_ID: account, AWS_REGION: region, DEPLOY_STAGE: stage } = process.env
writeFileSync('cdk.out/release-target.json', JSON.stringify({ account, region, stage }) + '\n')
JS
