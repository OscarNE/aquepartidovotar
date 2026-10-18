#!/usr/bin/env bash

set -euo pipefail

infra_directory="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
project_directory="$(dirname -- "$infra_directory")"

: "${AWS_ACCOUNT_ID:?Set AWS_ACCOUNT_ID to the target 12-digit account ID}"
export FRONTEND_AWS_REGION="${FRONTEND_AWS_REGION:-us-east-1}"
export BACKEND_AWS_REGION="${BACKEND_AWS_REGION:-eu-west-1}"
export DEPLOY_STAGE="${DEPLOY_STAGE:-prod}"
export AWS_PAGER=''

if [[ ! "$AWS_ACCOUNT_ID" =~ ^[0-9]{12}$ ||
      ! "$FRONTEND_AWS_REGION" =~ ^[a-z]{2}(-[a-z]+)+-[0-9]+$ ||
      ! "$BACKEND_AWS_REGION" =~ ^[a-z]{2}(-[a-z]+)+-[0-9]+$ ||
      ! "$DEPLOY_STAGE" =~ ^[a-z][a-z0-9-]{0,19}$ ]]; then
  echo 'Invalid AWS_ACCOUNT_ID, FRONTEND_AWS_REGION, BACKEND_AWS_REGION or DEPLOY_STAGE' >&2
  exit 1
fi

for executable in node pnpm; do
  command -v "$executable" >/dev/null
done
