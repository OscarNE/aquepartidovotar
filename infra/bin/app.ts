import { App, Tags } from 'aws-cdk-lib'
import { BackendStack } from '../lib/backend-stack'
import { readConfig } from '../lib/config'
import { FrontendStack } from '../lib/frontend-stack'

const app = new App()
const config = readConfig((key) => app.node.tryGetContext(key))
const env = { account: config.account, region: config.region }

new BackendStack(app, `Aqpv-${config.stage}-Backend`, { env })
new FrontendStack(app, `Aqpv-${config.stage}-Frontend`, {
  env,
  webAclArn: config.webAclArn,
})

Tags.of(app).add('Project', 'aquepartidovotar')
Tags.of(app).add('Stage', config.stage)
