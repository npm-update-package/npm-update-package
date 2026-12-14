import { ExecaError } from 'execa'
import assert from 'node:assert/strict'
import { it, mock } from 'node:test'
import { compileAllowedVersions } from '../options/compileAllowedVersions.js'
import type { runCommand } from '../terminal/runCommand.js'

const runCommandMock = mock.fn<typeof runCommand>()
mock.module('execa', {
  namedExports: {
    ExecaError,
    execa: async (command: string, args: string[]) => ({ stdout: await runCommandMock(command, ...args) })
  }
})
const { resolveAllowedVersions } = await import('./resolveAllowedVersions.js')

const checkVersion = async (age: string, times: unknown, release: unknown): Promise<Record<string, string>> => {
  const outputByQuery: Record<string, unknown> = {
    config: age,
    info: ['1.0.0', '1.1.0'],
    time: times,
    deprecated: release
  }
  runCommandMock.mock.mockImplementation(async (_command, operation, ...args) => {
    if (operation === 'config') {
      return age
    }
    const key = operation === 'view' ? (args.at(-1) ?? '') : operation
    return JSON.stringify(outputByQuery[key])
  })
  return await resolveAllowedVersions([{ name: 'example', currentVersion: '1.0.0', allowsVersion: compileAllowedVersions('<2') }])
}

await it('selects a stable release when npm has no minimum release age configured', async () => {
  const versions = await checkVersion('undefined', {}, { version: '1.1.0' })
  assert.equal(versions['example'], '1.1.0')
})

await it('falls back to the next eligible release when the newest one is deprecated', async () => {
  const checked: string[] = []
  runCommandMock.mock.mockImplementation(async (_command, operation, ...args) => {
    if (operation === 'config') {
      return 'undefined'
    }
    if (operation === 'info') {
      return '["1.1.0","1.2.0"]'
    }
    const spec = args.at(-4)
    assert.ok(spec)
    checked.push(spec)
    return spec === 'example@1.2.0'
      ? '{"version":"1.2.0","deprecated":"Deprecated release"}'
      : '{"version":"1.1.0"}'
  })

  const versions = await resolveAllowedVersions([{ name: 'example', currentVersion: '1.0.0', allowsVersion: compileAllowedVersions('<2') }])

  assert.equal(versions['example'], '1.1.0')
  assert.deepEqual(checked, ['example@1.2.0', 'example@1.1.0'])
})

await it('skips metadata lookups if no stable upgrade satisfies the constraint', async () => {
  runCommandMock.mock.mockImplementation(async (_command, operation) => {
    if (operation === 'config') {
      return 'undefined'
    }
    assert.equal(operation, 'info')
    return '["invalid","1.1.0-beta.1","1.0.0","2.0.0"]'
  })

  const versions = await resolveAllowedVersions([{ name: 'example', currentVersion: '1.0.0', allowsVersion: compileAllowedVersions('<2') }])

  assert.deepEqual(Object.keys(versions), [])
})

await it('interprets hourly and minute release ages and skips updates too recent to install', async () => {
  const published = new Date(Date.now() - 90 * 60 * 1000).toISOString()
  const times = { '1.1.0': published }
  const acceptedRelease = await checkVersion('75m', times, { version: '1.1.0' })
  const recentRelease = await checkVersion('2h', times, { version: '1.1.0' })
  assert.equal(acceptedRelease['example'], '1.1.0')
  assert.equal(recentRelease['example'], undefined)
})

await it('rejects malformed npm metadata and a version other than the one requested', async () => {
  await assert.rejects(checkVersion('undefined', {}, { version: '2.0.0' }), /Unexpected npm release metadata for example@1\.1\.0/)
  await assert.rejects(checkVersion('undefined', {}, { version: 123 }), /Unexpected npm release metadata for example@1\.1\.0/)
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
  runCommandMock.mock.mockImplementation(async (_command, operation, name) => {
    if (operation === 'config') {
      return 'undefined'
    }
    if (name === 'missing-package') {
      throw missing
    }
    return operation === 'info' ? '["1.1.0"]' : '{"version":"1.1.0"}'
  })
  const allowsVersion = compileAllowedVersions('<2')
  const versions = await resolveAllowedVersions([
    { name: 'missing-package', currentVersion: '1.0.0', allowsVersion },
    { name: 'available-package', currentVersion: '1.0.0', allowsVersion }
  ])
  assert.deepEqual(Object.entries(versions), [['available-package', '1.1.0']])
})

await it('propagates errors when npm could not run to completion', async () => {
  const error = Object.assign(new ExecaError(), { message: 'npm did not start.' })
  runCommandMock.mock.mockImplementation(async (_command, operation) => {
    if (operation === 'config') {
      return 'undefined'
    }
    throw error
  })
  await assert.rejects(resolveAllowedVersions([{
    name: 'example', currentVersion: '1.0.0', allowsVersion: compileAllowedVersions('<2')
  }]), error)
})
