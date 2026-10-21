# First AWS deployment: GitHub OIDC setup

This guide prepares account **354657266750** for frontend deployment from
`OscarNE/aquepartidovotar`. It does not execute any AWS changes automatically.

The frontend stack will be in **N. Virginia (`us-east-1`)**. The future backend
will be in **Ireland (`eu-west-1`)**. CloudFront itself is global; its custom ACM
certificates and CloudFront-scoped WAF ACLs require `us-east-1`, but its S3 origin
does not. We use N. Virginia for the frontend as requested. The initial deployment
uses `votamejor.es` in production, with an ACM certificate validated through the
existing Route 53 zone. Other stages use the default CloudFront hostname. No WAF
is created. See [domain deployment](deployment.md#dominio-votamejores) before the
first production deployment.

The authentication chain is:

```text
GitHub deployment job → GitHub OIDC token → AWS STS
  → aqpv-github-deploy (temporary session, one hour)
    → CDK bootstrap deployment roles → CloudFormation
    → frontend S3 upload and CloudFront invalidation
```

IAM providers and roles are account-wide: do not create separate OIDC providers
for Virginia and Ireland. See [AWS OIDC providers](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html)
and [GitHub's AWS OIDC guide](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws).

## 1. Prepare the GitHub environment

In the repository's **Settings → Environments**:

1. Create an environment named **`prod`**.
2. Under deployment branches and tags, select the option for selected branches
   and tags. Add **branch** rules for `release` and `release_*`.
3. Add required reviewers if desired and available for your GitHub plan.

The trust policy below identifies the environment, not a branch. These deployment
branch rules are therefore part of restricting who can obtain an AWS session.
Protect release branches and review changes to deployment code accordingly.

## 2. Create the OIDC provider in AWS

Sign in to account **354657266750** using your administrative identity. In
**IAM → Identity providers**, first check whether
`token.actions.githubusercontent.com` already exists. Reuse it if it has the
correct audience. Otherwise:

1. Choose **Add provider**.
2. Provider type: **OpenID Connect**.
3. Provider URL: **`https://token.actions.githubusercontent.com`**.
4. Audience: **`sts.amazonaws.com`**.
5. Add the provider.

Its ARN should be:

```text
arn:aws:iam::354657266750:oidc-provider/token.actions.githubusercontent.com
```

## 3. Create the deployment role

In **IAM → Roles → Create role**:

1. Choose **Custom trust policy** so the environment restriction can be specified
   exactly. Paste the JSON below.
2. Continue without attaching a broad managed permissions policy. The scoped
   deployment permissions will be added in step 5, after resource names are known.
3. Name the role **`aqpv-github-deploy`**, review it, and create it.
4. In the role, confirm the maximum session duration is at least one hour; the
   workflow requests 3,600 seconds.

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {
      "Federated": "arn:aws:iam::354657266750:oidc-provider/token.actions.githubusercontent.com"
    },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:OscarNE/aquepartidovotar:environment:prod"
      }
    }
  }]
}
```

Verify the subject for this repository before using this policy. GitHub repositories
created after July 15, 2026, or opted into immutable subjects, can include immutable
owner and repository IDs. If applicable, use the exact subject described in
[GitHub's current guidance](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws).
Do not replace the repository restriction with a wildcard to work around a mismatch.
AWS explains role creation and trust restrictions in its
[OIDC role guide](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-idp_oidc.html).

The role ARN, assuming the name above and no IAM path, will be:

```text
arn:aws:iam::354657266750:role/aqpv-github-deploy
```

No IAM user, access key, client secret, or stored OIDC token is needed. The action
requests a fresh token for each deployment and exchanges it for temporary AWS
credentials. A trust policy grants assumption; it does not grant deployment actions.

## 4. Bootstrap and create the frontend infrastructure once

Use your **administrative local AWS profile**, here called `aqpv-admin`. It is
separate from the GitHub role. From the repository root:

```sh
cd infra
pnpm install --frozen-lockfile
pnpm cdk bootstrap aws://354657266750/us-east-1 --profile aqpv-admin
pnpm cdk deploy Aqpv-prod-Frontend --profile aqpv-admin \
  -c account=354657266750 -c stage=prod \
  -c frontendRegion=us-east-1 -c backendRegion=eu-west-1 \
  --outputs-file cdk.out/initial-frontend-outputs.json
```

This creates only the frontend infrastructure. It does not deploy the backend or
upload the website. Keep `SiteBucketName`, `DistributionId` and `SiteUrl` from the
outputs. CloudFront may return an error until the first website upload.

Bootstrap is needed once per deployment region. Ireland can wait until the backend
is enabled. Do not add bootstrap permissions to the GitHub role. With the standard
bootstrap, the CloudFormation execution role has `AdministratorAccess` by default;
that is indirect deployment authority. If this is too broad for your account,
configure a scoped execution policy with `--cloudformation-execution-policies`.
The GitHub entry role itself does not need `AdministratorAccess`.
See [CDK bootstrap permissions](https://docs.aws.amazon.com/cdk/v2/guide/bootstrapping-env.html)
and [CDK role responsibilities](https://docs.aws.amazon.com/cdk/v2/guide/deploy.html).

## 5. Give the GitHub role its frontend deployment permissions

Open [deployment-policy.example.json](../infra/iam/deployment-policy.example.json)
and replace:

| Placeholder | Value |
|---|---|
| `<ACCOUNT_ID>` | `354657266750` |
| `<REGION>` | `us-east-1` |
| `<SITE_BUCKET_NAME>` | `SiteBucketName` from step 4 |
| `<DISTRIBUTION_ID>` | `DistributionId` from step 4 |

In **IAM → Roles → aqpv-github-deploy → Permissions → Add permissions → Create
inline policy**, select JSON, paste the completed policy, review it and save it as
**`aqpv-frontend-deploy`**.

This allows assuming the standard CDK deployment/file-publishing roles in Virginia,
listing/uploading the frontend bucket, and creating/waiting for invalidations of
that distribution. If your bootstrap has a nonstandard qualifier, update the
`cdk-hnb659fds-...` role names. The bootstrap roles must also trust the calling
account; standard same-account bootstrap supports this arrangement.

The policy deliberately omits Ireland and access to political response storage.
When backend deployment is needed, add the separate
[backend policy template](../infra/iam/backend-deployment-policy.example.json) after
bootstrapping Ireland. Enabling the workflow step alone does not grant access.

## 6. Configure GitHub variables

Under **Settings → Environments → prod → Environment variables**, add these
variables. Both build and deploy use `prod`; values are read at step execution
time so environment-scoped configuration is available. Build still has no AWS
credentials or OIDC token permission.

| Variable | Value |
|---|---|
| `AWS_ACCOUNT_ID` | `354657266750` |
| `FRONTEND_AWS_REGION` | `us-east-1` (also the default) |
| `BACKEND_AWS_REGION` | `eu-west-1` (also the default) |
| `DEPLOY_STAGE` | `prod` (also the default) |

In **Settings → Environments → prod → Environment variables**, add:

| Variable | Value |
|---|---|
| `AWS_DEPLOY_ROLE_ARN` | `arn:aws:iam::354657266750:role/aqpv-github-deploy` |

Leave `DEPLOY_BACKEND` unset or `false` for now. `AWS_WEB_ACL_ARN` is optional and
should also remain unset unless an ACL already exists. The old single `AWS_REGION`
variable is no longer used by this pipeline. No permanent AWS credential
secrets are required.

## 7. Deploy through GitHub

Push a branch such as **`release_v.01`** containing the workflow and changes. The
workflow will:

1. Build frontend artifacts, run infrastructure checks, and synthesize both stacks
   without AWS credentials.
2. Assume the GitHub role via OIDC in the `prod` environment.
3. Download and verify the separate frontend and infrastructure artifacts.
4. Run **Deploy frontend infrastructure** for only the stack in `us-east-1`.
5. Run **Upload frontend artifacts to S3 and invalidate CloudFront** as the next
   explicit step. It logs the target bucket, uploads the website, and waits for
   cache invalidation to complete.
6. Skip the separate backend deployment step by default.

Later, the backend step can be enabled through `DEPLOY_BACKEND=true` or the manual
workflow's `deploy_backend` checkbox. It targets **only the backend in `eu-west-1`**
and does not upload frontend files. It currently deploys an unfinished foundation:
the consumer remains TODO and response collection remains disabled.

Use `SiteUrl` to visit the frontend. Browser testing can be done later as agreed;
no live deployment or IAM changes were made while preparing these files.

If OIDC assumption fails, the workflow's **Show OIDC trust claims** step prints only
the issuer, audience, subject, role ARN and workflow reference. Compare its subject
exactly with the role trust policy, including any immutable IDs or custom claims;
also check the provider ARN's account and the audience. It never prints the token.
Do not replace the subject with a wildcard to diagnose a mismatch. If
assumption succeeds but deployment/upload fails, inspect the failed AWS action and
resource in the log and compare it with the permissions from step 5.
