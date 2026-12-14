import type { NpmLockfileContents } from './NpmLockfile.js'

/**
 * Finds the top-level resolution for a dependency in a modern or legacy npm lockfile.
 * @param lockfile - The parsed lockfile.
 * @param name - The dependency name as declared in the manifest.
 * @returns The resolved version, or `undefined` if it is absent.
 */
export const findLockedVersion = (lockfile: NpmLockfileContents | undefined, name: string): string | undefined => {
  return (lockfile?.packages?.[`node_modules/${name}`] ?? lockfile?.dependencies?.[name])?.version
}
