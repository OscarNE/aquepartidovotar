import { Duration, CfnOutput, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib'
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront'
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins'
import * as acm from 'aws-cdk-lib/aws-certificatemanager'
import * as route53 from 'aws-cdk-lib/aws-route53'
import * as targets from 'aws-cdk-lib/aws-route53-targets'
import * as s3 from 'aws-cdk-lib/aws-s3'
import type { Construct } from 'constructs'
import { CLEAN_URLS_CODE } from './clean-urls'

export interface FrontendStackProps extends StackProps {
  readonly webAclArn?: string
  readonly domain?: { readonly name: string; readonly hostedZoneId: string }
}

export class FrontendStack extends Stack {
  constructor(scope: Construct, id: string, props: FrontendStackProps) {
    super(scope, id, props)

    if (props.domain && props.env?.region !== 'us-east-1') {
      throw new Error('Custom domain certificates must be created in us-east-1')
    }
    const zone = props.domain && route53.HostedZone.fromHostedZoneAttributes(this, 'SiteZone', {
      hostedZoneId: props.domain.hostedZoneId,
      zoneName: props.domain.name,
    })
    const certificate = props.domain && zone && new acm.Certificate(this, 'SiteCertificate', {
      domainName: props.domain.name,
      subjectAlternativeNames: [`www.${props.domain.name}`],
      validation: acm.CertificateValidation.fromDns(zone),
    })
    const redirect = props.domain && new cloudfront.Function(this, 'CanonicalRedirect', {
      runtime: cloudfront.FunctionRuntime.JS_2_0,
      code: cloudfront.FunctionCode.fromInline(canonicalRedirectCode(props.domain.name)),
    })
    const functionAssociations = redirect ? [{
      function: redirect, eventType: cloudfront.FunctionEventType.VIEWER_REQUEST,
    }] : undefined

    const bucket = new s3.Bucket(this, 'SiteBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.RETAIN,
    })
    const origin = origins.S3BucketOrigin.withOriginAccessControl(bucket)
    const securityHeaders = new cloudfront.ResponseHeadersPolicy(this, 'SecurityHeaders', {
      securityHeadersBehavior: {
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: cloudfront.HeadersFrameOption.DENY, override: true },
        referrerPolicy: { referrerPolicy: cloudfront.HeadersReferrerPolicy.NO_REFERRER, override: true },
        strictTransportSecurity: {
          accessControlMaxAge: Duration.days(365),
          override: true,
        },
      },
    })
    const cleanUrls = new cloudfront.Function(this, 'CleanUrls', {
      runtime: cloudfront.FunctionRuntime.JS_2_0,
      code: cloudfront.FunctionCode.fromInline(CLEAN_URLS_CODE),
      comment: 'Clean addresses: /folder/ serves /folder/index.html; /folder/index.html and /folder redirect to /folder/',
    })
    const distribution = new cloudfront.Distribution(this, 'Distribution', {
      defaultRootObject: 'index.html',
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      webAclId: props.webAclArn,
      domainNames: props.domain ? [props.domain.name, `www.${props.domain.name}`] : undefined,
      certificate,
      minimumProtocolVersion: certificate ? cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021 : undefined,
      enableIpv6: true,
      defaultBehavior: {
        functionAssociations,
        origin,
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
        cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
        responseHeadersPolicy: securityHeaders,
        compress: true,
        functionAssociations: [{ function: cleanUrls, eventType: cloudfront.FunctionEventType.VIEWER_REQUEST }],
      },
      additionalBehaviors: {
        '/assets/*': {
          functionAssociations,
          origin,
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
          cachePolicy: new cloudfront.CachePolicy(this, 'ImmutableAssetsCache', {
            minTtl: Duration.days(365),
            defaultTtl: Duration.days(365),
            maxTtl: Duration.days(365),
            enableAcceptEncodingGzip: true,
            enableAcceptEncodingBrotli: true,
          }),
          responseHeadersPolicy: securityHeaders,
          compress: true,
        },
      },
    })

    if (zone && props.domain) {
      const target = route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(distribution))
      for (const [id, recordName] of [['Root', props.domain.name], ['Www', `www.${props.domain.name}`]] as const) {
        new route53.ARecord(this, `${id}Alias`, { zone, recordName, target })
        new route53.AaaaRecord(this, `${id}Ipv6Alias`, { zone, recordName, target })
      }
    }

    new CfnOutput(this, 'SiteUrl', { value: `https://${props.domain?.name ?? distribution.distributionDomainName}` })
    new CfnOutput(this, 'CloudFrontUrl', { value: `https://${distribution.distributionDomainName}` })
    new CfnOutput(this, 'DistributionId', { value: distribution.distributionId })
    new CfnOutput(this, 'SiteBucketName', { value: bucket.bucketName })
  }
}
