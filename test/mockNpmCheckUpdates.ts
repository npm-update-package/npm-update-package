import { mock } from 'node:test'
import type { Ncu } from 'npm-check-updates'

/**
 * Mocks the named run export before the application loads npm-check-updates.
 * @returns The mock and the original function for registry-backed tests.
 */
export const mockNpmCheckUpdates = async () => {
  type Run = (...args: Parameters<Ncu>) => ReturnType<Ncu>
  const { default: defaultExport, run: runNcu, ...otherExports } = await import('npm-check-updates')
  const run = mock.fn<Run>(async () => { throw new Error('unexpected call to npm-check-updates') })
  // Lazy-loaded registry code imports other exports from the same entry point.
  mock.module('npm-check-updates', { defaultExport, namedExports: { ...otherExports, run } })
  return { run, runNcu }
}
