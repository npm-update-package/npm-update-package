import assert from 'node:assert/strict'
import process from 'node:process'
import { it } from 'node:test'
import { LogLevel } from '../logger/LogLevel.js'
import { OutdatedPullRequestStrategy } from '../outdated-package-processor/OutdatedPullRequestStrategy.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { initOptions } from './initOptions.js'

await it('initOptions uses CLI defaults when only a token is given', async (context) => {
  const { argv } = process
  context.after(() => { process.argv = argv })
  process.argv = [...argv.slice(0, 2), '--token', 'test-token']

  const options = await initOptions()

  assert.equal(options.token, 'test-token')
  assert.deepEqual(options.labels, ['npm-update-package'])
  assert.equal(options.alignTypes, true)
  assert.equal(options.logLevel, LogLevel.Info)
  assert.equal(options.outdatedPrStrategy, OutdatedPullRequestStrategy.Recreate)
  assert.equal(options.fetchChangeLogs, true)
  assert.equal(options.draftPr, false)
  assert.deepEqual(options.dependencyTypes, Object.values(DependencyType))
})
