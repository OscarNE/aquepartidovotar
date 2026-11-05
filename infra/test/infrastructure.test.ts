import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { App } from 'aws-cdk-lib'
import { Match, Template } from 'aws-cdk-lib/assertions'
import { BackendStack } from '../lib/backend-stack'
import { readConfig } from '../lib/config'
import { FrontendStack } from '../lib/frontend-stack'
import { CLEAN_URLS_CODE } from '../lib/clean-urls'
import { canonicalRedirectCode } from '../lib/canonical-redirect'

test('configuration supports offline synthesis, account overrides and Spain', () => {
  assert.deepEqual(readConfig(() => undefined, {}), {
    stage: 'dev', account: undefined, frontendRegion: 'us-east-1', backendRegion: 'eu-west-1', webAclArn: undefined, domain: undefined,
  })
  const context: Record<string, unknown> = { account: '123456789012', backendRegion: 'eu-south-2', stage: 'prod' }
  const config = readConfig((key) => context[key], { CDK_DEFAULT_ACCOUNT: '999999999999' })
  assert.equal(config.account, '123456789012')
  assert.equal(config.frontendRegion, 'us-east-1')
  assert.equal(config.backendRegion, 'eu-south-2')
  assert.equal(config.stage, 'prod')
  assert.equal(readConfig(() => undefined, { CDK_DEFAULT_ACCOUNT: '999999999999' }).account, '999999999999')
})

test('production domain defaults apply only to production and can be overridden as a pair', () => {
  const defaults: Record<string, unknown> = {
    productionDomainName: 'votamejor.es', productionHostedZoneId: 'Z097036519MNOUJ2C5FNY',
  }
  const config = (extra: Record<string, unknown>) => readConfig((key) => ({ ...defaults, ...extra })[key], {})
  assert.equal(config({}).domain, undefined)
  assert.deepEqual(config({ stage: 'prod' }).domain, { name: 'votamejor.es', hostedZoneId: 'Z097036519MNOUJ2C5FNY' })
  assert.deepEqual(config({ domainName: 'test.example.com', hostedZoneId: 'Z123' }).domain,
    { name: 'test.example.com', hostedZoneId: 'Z123' })
  for (const extra of [
    { domainName: 'example.com' }, { hostedZoneId: 'Z123' },
    { domainName: 'https://example.com', hostedZoneId: 'Z123' },
    { domainName: 'example.com', hostedZoneId: '/hostedzone/Z123' },
    { stage: 'prod', frontendRegion: 'eu-west-1' },
  ]) assert.throws(() => config(extra))
})

test('custom domain uses the existing zone, a DNS-validated certificate and dual-stack aliases', () => {
  const template = Template.fromStack(new FrontendStack(new App(), 'Frontend', {
    env: { region: 'us-east-1' },
    domain: { name: 'votamejor.es', hostedZoneId: 'Z097036519MNOUJ2C5FNY' },
  }))
  template.resourceCountIs('AWS::Route53::HostedZone', 0)
  template.resourceCountIs('AWS::CertificateManager::Certificate', 1)
  template.hasResourceProperties('AWS::CertificateManager::Certificate', {
    DomainName: 'votamejor.es', SubjectAlternativeNames: ['www.votamejor.es'], ValidationMethod: 'DNS',
    DomainValidationOptions: Match.arrayWith([{
      DomainName: 'votamejor.es', HostedZoneId: 'Z097036519MNOUJ2C5FNY',
    }]),
  })
  template.resourceCountIs('AWS::CloudFront::Distribution', 1)
  template.resourceCountIs('AWS::CloudFront::Function', 1)
  template.hasResourceProperties('AWS::CloudFront::Distribution', {
    DistributionConfig: Match.objectLike({
      Aliases: ['votamejor.es', 'www.votamejor.es'], IPV6Enabled: true,
      ViewerCertificate: Match.objectLike({ AcmCertificateArn: Match.anyValue(), MinimumProtocolVersion: 'TLSv1.2_2021' }),
      DefaultCacheBehavior: Match.objectLike({ FunctionAssociations: [{ EventType: 'viewer-request', FunctionARN: Match.anyValue() }] }),
      CacheBehaviors: Match.arrayWith([Match.objectLike({ PathPattern: '/assets/*',
        FunctionAssociations: [{ EventType: 'viewer-request', FunctionARN: Match.anyValue() }],
      })]),
    }),
  })
  template.resourceCountIs('AWS::Route53::RecordSet', 4)
  for (const name of ['votamejor.es.', 'www.votamejor.es.']) {
    for (const type of ['A', 'AAAA']) template.hasResourceProperties('AWS::Route53::RecordSet', {
      HostedZoneId: 'Z097036519MNOUJ2C5FNY', Name: name, Type: type,
      AliasTarget: Match.objectLike({ DNSName: Match.anyValue(), HostedZoneId: Match.anyValue() }),
    })
  }
  template.hasOutput('SiteUrl', { Value: 'https://votamejor.es' })
  template.resourceCountIs('AWS::Lambda::Function', 0)
  // Exercise the function actually attached by CDK, including both routing rules.
  const functions = template.findResources('AWS::CloudFront::Function')
  const code = Object.values(functions)[0]?.Properties.FunctionCode as string
  const route = (uri: string, host = 'votamejor.es') => runInNewContext(`${code}; handler({ request })`, {
    request: { uri, headers: { host: { value: host } }, querystring: { debug: { value: '' } } },
  }) as { uri?: string; statusCode?: number; headers?: { location: { value: string } } }
  assert.equal(route('/temas/vivienda/').uri, '/temas/vivienda/index.html')
  assert.equal(route('/temas/vivienda').headers?.location.value, '/temas/vivienda/?debug')
  assert.equal(route('/test/index.html').headers?.location.value, '/test/?debug')
  assert.equal(route('/temas/vivienda/', 'www.votamejor.es').headers?.location.value, 'https://votamejor.es/temas/vivienda/?debug=')
  assert.equal(route('/assets/app.js', 'www.votamejor.es').headers?.location.value, 'https://votamejor.es/assets/app.js?debug=')
  assert.equal(route('/data/generales-2026/temas.json').uri, '/data/generales-2026/temas.json')
  assert.equal(route('/test/', 'example.cloudfront.net').uri, '/test/index.html')
  assert.throws(() => new FrontendStack(new App(), 'WrongRegion', {
    env: { region: 'eu-west-1' }, domain: { name: 'votamejor.es', hostedZoneId: 'Z123' },
  }), /us-east-1/)
})

test('www redirects preserve paths and encoded, empty and repeated query values', () => {
  const request: {
    headers: { host: { value: string } }; uri: string
    querystring: Record<string, { value: string; multiValue?: { value: string }[] }>
  } = {
    headers: { host: { value: 'www.votamejor.es' } }, uri: '/assets/file%20name.js',
    querystring: { q: { value: 'a%26b' }, tag: { value: 'one', multiValue: [{ value: 'one' }, { value: 'two' }] }, empty: { value: '' } },
  }
  const invoke = () => runInNewContext(`${canonicalRedirectCode('votamejor.es')}; handler({ request })`, { request }) as {
    statusCode: number; headers: { location: { value: string } }
  }
  assert.equal(invoke().statusCode, 301)
  assert.equal(invoke().headers.location.value, 'https://votamejor.es/assets/file%20name.js?q=a%26b&tag=one&tag=two&empty=')
  request.querystring = {}
  assert.equal(invoke().headers.location.value, 'https://votamejor.es/assets/file%20name.js')
  request.headers.host.value = 'votamejor.es'
  assert.equal(invoke(), request)
  request.headers.host.value = 'example.cloudfront.net'
  assert.equal(invoke(), request)
})

test('configuration rejects invalid account, region, stage and regional WAF ACLs', () => {
  for (const [key, value] of Object.entries({ account: 'TODO', frontendRegion: 'Virginia', backendRegion: 'Spain', stage: '../prod',
    webAclArn: 'arn:aws:wafv2:eu-west-1:123456789012:regional/webacl/name/id' })) {
    assert.throws(() => readConfig((name) => name === key ? value : undefined, {}))
  }
})

test('backend retains private data and queues, limits payloads and configures recovery', () => {
  const template = Template.fromStack(new BackendStack(new App(), 'Backend'))
  template.resourceCountIs('AWS::SQS::Queue', 2)
  template.hasResource('AWS::SQS::Queue', {
    DeletionPolicy: 'Retain',
    Properties: Match.objectLike({
      SqsManagedSseEnabled: true,
      MaximumMessageSize: 32768,
      VisibilityTimeout: 180,
      MessageRetentionPeriod: 345600,
      RedrivePolicy: { deadLetterTargetArn: Match.anyValue(), maxReceiveCount: 5 },
    }),
  })
  template.hasResourceProperties('AWS::SQS::Queue', { MessageRetentionPeriod: 1209600 })
  template.hasResource('AWS::S3::Bucket', {
    DeletionPolicy: 'Retain',
    Properties: Match.objectLike({
      BucketEncryption: { ServerSideEncryptionConfiguration: [{ ServerSideEncryptionByDefault: { SSEAlgorithm: 'AES256' } }] },
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true, BlockPublicPolicy: true, IgnorePublicAcls: true, RestrictPublicBuckets: true,
      },
    }),
  })
  template.hasResourceProperties('AWS::S3::BucketPolicy', {
    PolicyDocument: { Statement: Match.arrayWith([Match.objectLike({
      Effect: 'Deny', Condition: { Bool: { 'aws:SecureTransport': 'false' } },
    })]) },
  })
  template.hasResourceProperties('AWS::CloudWatch::Alarm', { Threshold: 900 })
  template.hasResourceProperties('AWS::CloudWatch::Alarm', { Threshold: 1 })
})

test('unfinished backend cannot receive or acknowledge submissions', () => {
  const template = Template.fromStack(new BackendStack(new App(), 'Backend'))
  template.hasResourceProperties('AWS::ApiGatewayV2::Api', { DisableExecuteApiEndpoint: true })
  template.hasResourceProperties('AWS::ApiGatewayV2::Route', { RouteKey: 'POST /submissions' })
  template.hasResourceProperties('AWS::ApiGatewayV2::Integration', {
    IntegrationSubtype: 'SQS-SendMessage',
    RequestParameters: { QueueUrl: Match.anyValue(), MessageBody: '$request.body' },
  })
  template.hasResourceProperties('AWS::IAM::Policy', {
    PolicyDocument: { Statement: [Match.objectLike({
      Effect: 'Allow', Action: 'sqs:SendMessage', Resource: Match.anyValue(),
    })] },
  })
  for (const type of ['AWS::ApiGatewayV2::Stage', 'AWS::Lambda::Function', 'AWS::Lambda::EventSourceMapping']) {
    template.resourceCountIs(type, 0)
  }
})

test('frontend uses private S3, signed OAC, HTTPS and distinct cache policies', () => {
  const template = Template.fromStack(new FrontendStack(new App(), 'Frontend', {}))
  template.hasResourceProperties('AWS::S3::Bucket', {
    PublicAccessBlockConfiguration: {
      BlockPublicAcls: true, BlockPublicPolicy: true, IgnorePublicAcls: true, RestrictPublicBuckets: true,
    },
    WebsiteConfiguration: Match.absent(),
  })
  template.hasResourceProperties('AWS::CloudFront::OriginAccessControl', {
    OriginAccessControlConfig: Match.objectLike({
      OriginAccessControlOriginType: 's3', SigningBehavior: 'always', SigningProtocol: 'sigv4',
    }),
  })
  template.hasResourceProperties('AWS::S3::BucketPolicy', {
    PolicyDocument: { Statement: Match.arrayWith([Match.objectLike({
      Effect: 'Allow', Principal: { Service: 'cloudfront.amazonaws.com' },
      Condition: { StringEquals: { 'AWS:SourceArn': Match.anyValue() } },
    })]) },
  })
  template.hasResourceProperties('AWS::CloudFront::Distribution', {
    DistributionConfig: Match.objectLike({
      DefaultRootObject: 'index.html',
      DefaultCacheBehavior: Match.objectLike({
        ViewerProtocolPolicy: 'redirect-to-https',
        CachePolicyId: '4135ea2d-6df8-44a3-9df3-4b5a84be39ad',
      }),
      CacheBehaviors: Match.arrayWith([Match.objectLike({ PathPattern: '/assets/*' })]),
    }),
  })
  // Clean addresses: a CloudFront Function on the pages' viewer requests.
  template.resourceCountIs('AWS::CloudFront::Function', 1)
  template.hasResourceProperties('AWS::CloudFront::Distribution', {
    DistributionConfig: Match.objectLike({
      DefaultCacheBehavior: Match.objectLike({
        FunctionAssociations: [Match.objectLike({ EventType: 'viewer-request' })],
      }),
    }),
  })
  // Publishing happens after CDK in the release script, without a deployment Lambda.
  template.resourceCountIs('Custom::CDKBucketDeployment', 0)
  template.resourceCountIs('AWS::Lambda::Function', 0)
})

test('a European frontend stack can attach an existing global WAF ACL', () => {
  const webAclArn = 'arn:aws:wafv2:us-east-1:123456789012:global/webacl/aqpv/00000000-0000-0000-0000-000000000000'
  const template = Template.fromStack(new FrontendStack(new App(), 'Frontend', {
    env: { account: '123456789012', region: 'eu-south-2' }, webAclArn,
  }))
  template.hasResourceProperties('AWS::CloudFront::Distribution', {
    DistributionConfig: Match.objectLike({ WebACLId: webAclArn }),
  })
  template.resourceCountIs('AWS::WAFv2::WebACL', 0)
})

test('clean addresses: folders serve their index, old and bare addresses redirect, files pass', () => {
  const handler = new Function(`${CLEAN_URLS_CODE}; return handler`)() as (event: unknown) => {
    uri?: string, statusCode?: number, headers?: { location: { value: string } }
  }
  const run = (uri: string, querystring: Record<string, { value: string }> = {}) => handler({ request: { uri, querystring } })
  assert.equal(run('/').uri, '/index.html')
  assert.equal(run('/metodologia/').uri, '/metodologia/index.html')
  assert.equal(run('/temas/vivienda/').uri, '/temas/vivienda/index.html')
  for (const [from, to] of [['/metodologia/index.html', '/metodologia/'], ['/index.html', '/'], ['/metodologia', '/metodologia/']] as const) {
    const answer = run(from)
    assert.equal(answer.statusCode, 301)
    assert.equal(answer.headers?.location.value, to)
  }
  assert.equal(run('/test/index.html', { final: { value: '' } }).headers?.location.value, '/test/?final')
  assert.equal(run('/assets/index-abc.js').uri, '/assets/index-abc.js')
  assert.equal(run('/data/quiz-votaciones.json').uri, '/data/quiz-votaciones.json')
})
