import assert from 'node:assert/strict'
import { it } from 'node:test'
import type { Terminal } from '../terminal/Terminal.js'
import { resolveAllowedVersions } from './resolveAllowedVersions.js'

const checkVersion = async (age: string, published: string, release: unknown): Promise<Record<string, string>> => {
  const terminals: Record<string, unknown> = {
    config: age,
    info: ['1.0.0', '1.1.0'],
    time: { '1.1.0': published },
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
  return await resolveAllowedVersions(terminal, [{ name: 'example', currentVersion: '1.0.0', ranges: ['<2'] }])
}

await it('selects a stable release when npm has no minimum release age configured', async () => {
  const versions = await checkVersion('undefined', '', { version: '1.1.0' })
  assert.equal(versions['example'], '1.1.0')
})

await it('interprets hourly and minute release ages and skips updates too recent to install', async () => {
  const published = new Date(Date.now() - 90 * 60 * 1000).toISOString()
  const acceptedRelease = await checkVersion('75m', published, { version: '1.1.0' })
  const recentRelease = await checkVersion('2h', published, { version: '1.1.0' })
  assert.equal(acceptedRelease['example'], '1.1.0')
  assert.equal(recentRelease['example'], undefined)
})

await it('rejects npm metadata when the returned release differs from the requested version', async () => {
  await assert.rejects(checkVersion('undefined', '', { version: '2.0.0' }), /Unexpected npm release metadata for example@1\.1\.0/)
})
