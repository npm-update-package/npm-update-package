import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

export const withVersionRegistry = async <T> (
  versions: Record<string, string>,
  useRegistry: (registry: string) => Promise<T>
): Promise<T> => {
  // Let npm-check-updates apply the selected versions using its usual manifest handling.
  const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-registry-'))
  try {
    const registry = path.join(directory, 'versions.json')
    await writeFile(registry, JSON.stringify(versions))
    return await useRegistry(registry)
  } finally {
    await rm(directory, { force: true, recursive: true })
  }
}
