import assert from 'node:assert/strict'
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  it,
  type TestContext
} from 'node:test'
import { readConfig } from './readConfig.js'

const configName = 'npm-update-package.config'

const createProject = async (context: TestContext): Promise<string> => {
  const project = await mkdtemp(path.join(tmpdir(), 'npm-update-package-config-'))
  context.after(async () => { await rm(project, { recursive: true, force: true }) })
  return project
}

await it('reads only a config in the working directory', async (context) => {
  const parent = await createProject(context)
  const project = path.join(parent, 'project')
  await mkdir(path.join(project, '.config'), { recursive: true })
  await writeFile(path.join(parent, `${configName}.json`), '{"logLevel":"debug"}')
  await writeFile(path.join(project, '.config', `${configName}.json`), '{"logLevel":"debug"}')
  assert.deepEqual(await readConfig(project), {})
})

await it('loads the supported config formats', async (context) => {
  const root = await createProject(context)
  const esm = "export default { logLevel: 'info' }"
  const typed = "const logLevel: string = 'info'; export default { logLevel }"
  const commonjs = "module.exports = { logLevel: 'info' }"
  const json = '{"logLevel":"info"}'
  const yaml = 'logLevel: info'
  const formats = {
    ts: typed,
    mts: typed,
    cts: typed,
    js: esm,
    mjs: esm,
    cjs: commonjs,
    json,
    jsonc: '{/* Log level */ "logLevel":"info"}',
    json5: "{logLevel:'info',}",
    yaml,
    yml: yaml,
    toml: 'logLevel = "info"'
  }

  for (const [extension, content] of Object.entries(formats)) {
    const project = path.join(root, extension)
    await mkdir(project)
    await writeFile(path.join(project, 'package.json'), '{"type":"module"}')
    await writeFile(path.join(project, `${configName}.${extension}`), content)
    assert.deepEqual(await readConfig(project), { logLevel: 'info' }, extension)
  }
})

await it('rejects multiple configuration files', async (context) => {
  const project = await createProject(context)
  await writeFile(path.join(project, `${configName}.json`), '{}')
  await writeFile(path.join(project, `${configName}.ts`), 'export default {}')
  await assert.rejects(readConfig(project), /Multiple configuration files.*config\.ts.*config\.json/)
})

await it('rejects a directory with a configuration filename', async (context) => {
  const project = await createProject(context)
  await mkdir(path.join(project, `${configName}.json`))
  await assert.rejects(readConfig(project), /config\.json\. Expected a file/)
})

await it('rejects invalid JSON and reports invalid options without their values', async (context) => {
  const project = await createProject(context)
  const file = path.join(project, `${configName}.json`)
  await writeFile(file, '{/* comments belong in JSONC */}')
  await assert.rejects(readConfig(project), /Failed to load configuration.*config\.json/)

  await writeFile(file, '[]')
  await assert.rejects(readConfig(project), /Expected a configuration object/)

  await writeFile(file, 'null')
  await assert.rejects(readConfig(project), /Expected a configuration object/)

  await writeFile(file, '1')
  await assert.rejects(readConfig(project), /Expected a configuration object/)

  for (const key of ['githubToken', 'token']) {
    await writeFile(file, JSON.stringify({ [key]: 'do-not-print' }))
    await assert.rejects(readConfig(project), { message: `Failed to load configuration from ${file}. Unknown configuration options: ${key}.` })
  }

  await writeFile(file, '{"logLevel":null}')
  await assert.rejects(readConfig(project), /Invalid configuration options: logLevel/)
})

await it('requires a nonempty list of supported dependency types when dependencyTypes is specified', async (context) => {
  const project = await createProject(context)
  const file = path.join(project, `${configName}.json`)
  await writeFile(file, '{"dependencyTypes":[]}')
  await assert.rejects(readConfig(project), /Invalid configuration options: dependencyTypes/)

  await writeFile(file, '{"dependencyTypes":["dependencies","bundledDependencies"]}')
  await assert.rejects(readConfig(project), /Invalid configuration options: dependencyTypes/)

  await writeFile(file, '{"dependencyTypes":["peerDependencies"]}')
  assert.deepEqual(await readConfig(project), { dependencyTypes: ['peerDependencies'] })
})

await it('rejects malformed JSONC instead of applying a partial config', async (context) => {
  const project = await createProject(context)
  await writeFile(path.join(project, `${configName}.jsonc`), '{"logLevel":"info", invalid}')
  await assert.rejects(readConfig(project), /Failed to load configuration.*config\.jsonc/)
})

await it('allows trailing commas in JSONC objects and arrays', async (context) => {
  const project = await createProject(context)
  const file = path.join(project, `${configName}.jsonc`)
  await writeFile(file, '{"ignoreDeps":["example",],}')

  assert.deepEqual(await readConfig(project), { ignoreDeps: ['example'] })
})

await it('ignores c12 metadata in JSONC while preserving comment-like text in strings', async (context) => {
  const project = await createProject(context)
  const file = path.join(project, `${configName}.jsonc`)
  await writeFile(file, '{/* Comment */ "$meta": {}, "prBodyNotes": "https://example.com/,}"}')

  assert.deepEqual(await readConfig(project), { prBodyNotes: 'https://example.com/,}' })
})

await it('rejects an explicit null option in a data file', async (context) => {
  const project = await createProject(context)
  await writeFile(path.join(project, `${configName}.yaml`), 'logLevel: null\n')
  await assert.rejects(readConfig(project), /Invalid configuration options: logLevel/)
})

await it('preserves configuration errors when ignoreDeps is present', async (context) => {
  const project = await createProject(context)
  const file = path.join(project, `${configName}.json`)

  await writeFile(file, JSON.stringify({ ignoreDeps: 'eslint' }))
  await assert.rejects(readConfig(project), /Invalid configuration options: ignoreDeps\.$/)

  await writeFile(file, JSON.stringify({ ignoreDeps: ['eslint'], logLevel: 'invalid' }))
  await assert.rejects(readConfig(project), /Invalid configuration options: logLevel\.$/)
})

await it('rejects NaN in numeric configuration options', async (context) => {
  const cases = {
    yaml: ['assigneesSampleSize: .nan', 'assigneesSampleSize'],
    json5: ['{ assigneesSampleSize: NaN, reviewersSampleSize: NaN }', 'assigneesSampleSize, reviewersSampleSize']
  } as const

  for (const [extension, [content, keys]] of Object.entries(cases)) {
    const project = await createProject(context)
    const file = path.join(project, `${configName}.${extension}`)
    await writeFile(file, content)

    await assert.rejects(readConfig(project), { message: `Failed to load configuration from ${file}. Invalid configuration options: ${keys}.` })
  }
})

await it('ignores c12 metadata in data files', async (context) => {
  const project = await createProject(context)
  const file = path.join(project, `${configName}.yaml`)

  for (const content of ['$meta:\n  name: example\n', '$meta: {}\n', '$meta: null\n', '$meta: false\n']) {
    await writeFile(file, `logLevel: debug\n${content}`)
    assert.deepEqual(await readConfig(project), { logLevel: 'debug' })
  }
})

await it('ignores c12 metadata returned by a configuration module', async (context) => {
  const project = await createProject(context)
  const file = path.join(project, `${configName}.mjs`)
  await writeFile(file, 'export default async () => ({ logLevel: "debug", $meta: {} })')

  assert.deepEqual(await readConfig(project), { logLevel: 'debug' })
})

await it('loads a symlink using the configuration format of its target', async (context) => {
  const project = await createProject(context)
  const file = path.join(project, `${configName}.mjs`)
  const target = path.join(project, 'settings.yaml')
  await writeFile(target, 'logLevel: debug\n')
  await symlink(target, file)

  assert.deepEqual(await readConfig(project), { logLevel: 'debug' })
})

await it('rejects a non-object configuration in a data file', async (context) => {
  const project = await createProject(context)
  await writeFile(path.join(project, `${configName}.yaml`), 'false\n')
  await assert.rejects(readConfig(project), /Expected a configuration object/)
})

await it('uses the result of a CommonJS TypeScript configuration function', async (context) => {
  const project = await createProject(context)
  const file = path.join(project, `${configName}.cts`)
  await writeFile(file, 'export = async () => ({ logLevel: "debug" })')

  assert.deepEqual(await readConfig(project), { logLevel: 'debug' })
})

await it('loads a transpiled CommonJS configuration with named exports', async (context) => {
  const project = await createProject(context)
  const file = path.join(project, `${configName}.cjs`)
  await writeFile(file, `
    Object.defineProperty(exports, '__esModule', { value: true })
    exports.logLevel = 'debug'
  `)

  assert.deepEqual(await readConfig(project), { logLevel: 'debug' })
})

await it('rejects null and primitive CommonJS TypeScript exports', async (context) => {
  const root = await createProject(context)

  for (const value of ['null', 'false']) {
    const project = path.join(root, value)
    const file = path.join(project, `${configName}.cts`)
    await mkdir(project)
    await writeFile(file, `export = ${value}`)

    await assert.rejects(readConfig(project), /Expected a configuration object/)
  }
})

await it('reports the file when a configuration module throws a non-Error value', async (context) => {
  const project = await createProject(context)
  const file = path.join(project, `${configName}.cjs`)
  await writeFile(file, "throw 'example'")
  await assert.rejects(readConfig(project), { message: `Failed to load configuration from ${file}. Unknown error.` })
})

await it('executes a failing configuration module only once', async (context) => {
  const root = await createProject(context)

  for (const extension of ['mjs', 'ts']) {
    const project = path.join(root, extension)
    const marker = path.join(project, 'executions')
    const file = path.join(project, `${configName}.${extension}`)
    await mkdir(project)
    await writeFile(path.join(project, 'package.json'), '{"type":"module"}')
    await writeFile(file, String.raw`
      import { appendFileSync } from 'node:fs'
      appendFileSync(${JSON.stringify(marker)}, 'run\n')
      throw new Error('configuration failed')
    `)

    await assert.rejects(readConfig(project), { message: `Failed to load configuration from ${file}. configuration failed` })
    assert.equal(await readFile(marker, 'utf8'), 'run\n', extension)
  }
})
