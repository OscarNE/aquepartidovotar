import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib'
import * as apigateway from 'aws-cdk-lib/aws-apigatewayv2'
import { HttpSqsIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations'
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch'
import * as s3 from 'aws-cdk-lib/aws-s3'
import * as sqs from 'aws-cdk-lib/aws-sqs'
import type { Construct } from 'constructs'

export class BackendStack extends Stack {
  readonly submissionsQueue: sqs.Queue
  readonly responsesBucket: s3.Bucket

  constructor(scope: Construct, id: string, props: StackProps = {}) {
    super(scope, id, props)

    const deadLetterQueue = new sqs.Queue(this, 'DeadLetterQueue', {
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
      retentionPeriod: Duration.days(14),
      removalPolicy: RemovalPolicy.RETAIN,
    })
    this.submissionsQueue = new sqs.Queue(this, 'SubmissionsQueue', {
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
      retentionPeriod: Duration.days(4),
      visibilityTimeout: Duration.minutes(3),
      maxMessageSizeBytes: 32 * 1024,
      deadLetterQueue: { queue: deadLetterQueue, maxReceiveCount: 5 },
      removalPolicy: RemovalPolicy.RETAIN,
    })

    this.responsesBucket = new s3.Bucket(this, 'ResponsesBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.RETAIN,
      lifecycleRules: [{ abortIncompleteMultipartUploadAfter: Duration.days(1) }],
    })

    // No stage and no public endpoint: deploying the foundation must not collect responses.
    const api = new apigateway.HttpApi(this, 'SubmissionsApi', {
      createDefaultStage: false,
      disableExecuteApiEndpoint: true,
      description: 'Submission API foundation; ingestion is disabled until the consumer is implemented',
    })
    api.addRoutes({
      path: '/submissions',
      methods: [apigateway.HttpMethod.POST],
      integration: new HttpSqsIntegration('SendSubmission', {
        queue: this.submissionsQueue,
        parameterMapping: new apigateway.ParameterMapping()
          .custom('QueueUrl', this.submissionsQueue.queueUrl)
          .custom('MessageBody', '$request.body'),
      }),
    })

    new cloudwatch.Alarm(this, 'QueueAgeAlarm', {
      metric: this.submissionsQueue.metricApproximateAgeOfOldestMessage({ period: Duration.minutes(5) }),
      threshold: 900,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      alarmDescription: 'A submission has waited over 15 minutes; investigate before messages expire',
    })
    new cloudwatch.Alarm(this, 'DeadLetterAlarm', {
      metric: deadLetterQueue.metricApproximateNumberOfMessagesVisible({ period: Duration.minutes(5) }),
      threshold: 1,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      alarmDescription: 'At least one submission needs investigation in the DLQ',
    })

    // TODO(backend): choose Lambda code vs container image, then implement validation,
    // idempotent writes to responsesBucket, partial batch failures and bounded concurrency.
    // Add SqsEventSource with reportBatchItemFailures; match visibility timeout to Lambda timeout.
    // Grant only queue consumption and required S3 writes to the consumer execution role.
    // Only then enable the POST /submissions route with a public endpoint and throttled stage,
    // restricted CORS and operational logs without political answers/IPs.
    // Consent, retention, abuse controls and schema validation must be settled before collection.
    // Read docs/proteccion-datos.md first: in Spain consent alone cannot lift the ban on
    // processing whose main purpose is identifying ideology (LOPDGDD art. 9.1), so storing
    // individual answers is not an option as designed; responsesBucket also lacks expiry.

    new CfnOutput(this, 'SubmissionsQueueUrl', { value: this.submissionsQueue.queueUrl })
    new CfnOutput(this, 'DeadLetterQueueUrl', { value: deadLetterQueue.queueUrl })
    new CfnOutput(this, 'ResponsesBucketName', { value: this.responsesBucket.bucketName })
    new CfnOutput(this, 'ApiId', { value: api.apiId })
    new CfnOutput(this, 'ConsumerStatus', { value: 'TODO: Lambda packaging and implementation; ingestion disabled' })
  }
}
