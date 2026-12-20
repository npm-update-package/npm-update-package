import assert from 'node:assert/strict'
import { it } from 'node:test'
import { compilePackageExclusions } from './compilePackageExclusions.js'

it('uses case-sensitive literal names without pattern or list expansion', () => {
  const excluded = compilePackageExclusions({ ignoreDeps: ['Foo', '@types/*', '/^test/', 'a,b'] })
  assert.equal(excluded('Foo'), true)
  for (const name of ['foo', '@types/node', 'test', 'a', 'b']) {
    assert.equal(excluded(name), false)
  }
})

it('uses the last matching enabled action unless the dependency is explicitly ignored', () => {
  const excluded = compilePackageExclusions({
    ignoreDeps: ['@types/jest'],
    packageRules: [
      { matchPackageNames: ['@types/*', '!@types/react'], enabled: false },
      { matchPackageNames: ['/^@types/(node|jest)$/'], enabled: true },
      { matchPackageNames: ['*'], groupName: 'Tools' }
    ]
  })
  assert.equal(excluded('@types/node'), false)
  assert.equal(excluded('@types/react'), false)
  assert.equal(excluded('@types/jest'), true)
  assert.equal(excluded('@types/express'), true)
  assert.equal(excluded('express'), false)
})
