export type ContextReader = (key: string) => unknown

export function readConfig(context: ContextReader, environment: NodeJS.ProcessEnv = process.env) {
  const stage = context('stage') ?? 'dev'
  const account = context('account') ?? environment.CDK_DEFAULT_ACCOUNT
  const frontendRegion = context('frontendRegion') ?? 'us-east-1'
  const backendRegion = context('backendRegion') ?? 'eu-west-1'
  const webAclArn = context('webAclArn')
  const domainName = context('domainName') ?? (stage === 'prod' ? context('productionDomainName') : undefined)
  const hostedZoneId = context('hostedZoneId') ?? (stage === 'prod' ? context('productionHostedZoneId') : undefined)

  if (typeof stage !== 'string' || !/^[a-z][a-z0-9-]{0,19}$/.test(stage)) {
    throw new Error('stage must start with a lowercase letter and contain up to 20 lowercase letters, digits or hyphens')
  }
  if (account !== undefined && (typeof account !== 'string' || !/^\d{12}$/.test(account))) {
    throw new Error('account must be a 12-digit AWS account ID')
  }
  for (const [name, region] of Object.entries({ frontendRegion, backendRegion })) {
    if (typeof region !== 'string' || !/^[a-z]{2}(?:-[a-z]+)+-\d+$/.test(region)) {
      throw new Error(`${name} must be an AWS region identifier`)
    }
  }
  if (webAclArn !== undefined && (typeof webAclArn !== 'string' ||
      !/^arn:aws:wafv2:us-east-1:\d{12}:global\/webacl\/.+$/.test(webAclArn))) {
    throw new Error('webAclArn must identify an existing CloudFront-scoped WAF ACL in us-east-1')
  }

  if ((domainName === undefined) !== (hostedZoneId === undefined)) {
    throw new Error('domainName and hostedZoneId must be configured together')
  }
  let domain: { name: string; hostedZoneId: string } | undefined
  if (domainName !== undefined) {
    if (typeof domainName !== 'string' || domainName.length > 253 ||
        !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domainName)) {
      throw new Error('domainName must be a lowercase DNS domain without a trailing dot')
    }
    if (typeof hostedZoneId !== 'string' || !/^Z[A-Z0-9]+$/.test(hostedZoneId)) {
      throw new Error('hostedZoneId must be a Route 53 hosted zone ID')
    }
    if (frontendRegion !== 'us-east-1') {
      throw new Error('a custom domain requires frontendRegion=us-east-1 for the ACM certificate')
    }
    domain = { name: domainName, hostedZoneId }
  }

  return { stage, account, frontendRegion: String(frontendRegion), backendRegion: String(backendRegion), webAclArn, domain }
}
