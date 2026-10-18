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

node scripts/verify-release.mjs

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

echo 'Frontend stack deployed; run publish-frontend.sh to upload the website'
