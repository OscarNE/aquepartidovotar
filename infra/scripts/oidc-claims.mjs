// Diagnostic only: inspect the claims used for IAM trust matching, not credentials.
// Do not log the JWT, request bearer token, request URL or complete response body.
const requestUrl = process.env.ACTIONS_ID_TOKEN_REQUEST_URL
const requestToken = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN
if (!requestUrl || !requestToken) {
  throw new Error('OIDC is unavailable; this step requires id-token: write on GitHub Actions')
}

const url = new URL(requestUrl)
url.searchParams.set('audience', 'sts.amazonaws.com')
const response = await fetch(url, {
  headers: { Authorization: `Bearer ${requestToken}` },
  signal: AbortSignal.timeout(15000),
})
if (!response.ok) throw new Error(`Could not request OIDC diagnostic token (HTTP ${response.status})`)
const body = await response.json()
if (typeof body.value !== 'string' || body.value.split('.').length !== 3) {
  throw new Error('Unexpected OIDC token response')
}
const claims = JSON.parse(Buffer.from(body.value.split('.')[1], 'base64url').toString('utf8'))
console.log(JSON.stringify({
  roleArn: process.env.AWS_DEPLOY_ROLE_ARN,
  issuer: claims.iss,
  audience: claims.aud,
  subject: claims.sub,
  workflow: process.env.GITHUB_WORKFLOW_REF,
}, null, 2))
