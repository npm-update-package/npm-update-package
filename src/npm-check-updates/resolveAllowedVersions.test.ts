import { ExecaError } from 'execa'
import assert from 'node:assert/strict'
import { it } from 'node:test'
import { compileAllowedVersions } from '../options/compileAllowedVersions.js'
import type { Terminal } from '../terminal/Terminal.js'
import { resolveAllowedVersions } from './resolveAllowedVersions.js'

const checkVersion = async (age: string, times: unknown, release: unknown): Promise<Record<string, string>> => {
  const terminals: Record<string, unknown> = {
    config: age,
    info: ['1.0.0', '1.1.0'],
    time: times,
    deprecated: release
  }
  const terminal: Terminal = {
    async run (_command, operation, ...args) {
      if (operation === 'config') {
        return age
      }
      const key = operation === 'view' ? (args.at(-1) ?? '') : operation
      return JSON.stringify(terminals[key])
    }
  }
  return await resolveAllowedVersions(terminal, [{ name: 'example', currentVersion: '1.0.0', allowsVersion: compileAllowedVersions('<2') }])
}

await it('selects a stable release when npm has no minimum release age configured', async () => {
  const versions = await checkVersion('undefined', {}, { version: '1.1.0' })
  assert.equal(versions['example'], '1.1.0')
})

await it('interprets hourly and minute release ages and skips updates too recent to install', async () => {
  const published = new Date(Date.now() - 90 * 60 * 1000).toISOString()
  const times = { '1.1.0': published }
  const acceptedRelease = await checkVersion('75m', times, { version: '1.1.0' })
  const recentRelease = await checkVersion('2h', times, { version: '1.1.0' })
  assert.equal(acceptedRelease['example'], '1.1.0')
  assert.equal(recentRelease['example'], undefined)
})

await it('rejects npm metadata when the returned release differs from the requested version', async () => {
  await assert.rejects(checkVersion('undefined', {}, { version: '2.0.0' }), /Unexpected npm release metadata for example@1\.1\.0/)
})

await it('skips a release with no publication timestamp when an age limit is set', async () => {
  const versions = await checkVersion('7', {}, { version: '1.1.0' })
  assert.equal(versions['example'], undefined)
})

await it('rejects malformed publication times from npm', async () => {
  await assert.rejects(checkVersion('7', { '1.1.0': 123 }, { version: '1.1.0' }), /Unexpected npm release times for example/)
})

await it('continues resolving other dependencies after an npm lookup fails', async () => {
  const missing = Object.assign(new ExecaError(), {
    exitCode: 1,
    shortMessage: 'Registry lookup failed.'
  })
  const terminal: Terminal = {
    async run (_command, operation, name) {
      if (operation === 'config') {
        return 'undefined'
      }
      if (name === 'missing-package') {
        throw missing
      }
      return operation === 'info' ? '["1.1.0"]' : '{"version":"1.1.0"}'
    }
  }
  const allowsVersion = compileAllowedVersions('<2')
  const versions = await resolveAllowedVersions(terminal, [
    { name: 'missing-package', currentVersion: '1.0.0', allowsVersion },
    { name: 'available-package', currentVersion: '1.0.0', allowsVersion }
  ])
  assert.deepEqual(Object.entries(versions), [['available-package', '1.1.0']])
})

await it('propagates errors when npm could not run to completion', async () => {
  const error = Object.assign(new ExecaError(), { message: 'npm did not start.' })
  const terminal: Terminal = {
    async run (_command, operation) {
      if (operation === 'config') {
        return 'undefined'
      }
      throw error
    }
  }
  await assert.rejects(resolveAllowedVersions(terminal, [{
    name: 'example', currentVersion: '1.0.0', allowsVersion: compileAllowedVersions('<2')
  }]), error)
})
