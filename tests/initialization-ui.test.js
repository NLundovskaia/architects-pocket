import test from 'node:test'
import assert from 'node:assert/strict'
import { renderInitialization } from '../src/ui/render.js'

function fakeRoot() {
  return { dataset: {}, innerHTML: '' }
}

test('loading, empty, network failure, and invalid-data states are explicit', () => {
  const root = fakeRoot()
  renderInitialization(root, { status: 'loading' })
  assert.match(root.innerHTML, /Loading the course glossary/)
  assert.match(root.innerHTML, /aria-busy="true"/)
  assert.doesNotMatch(root.innerHTML, /Retry loading/)

  renderInitialization(root, { status: 'empty' })
  assert.match(root.innerHTML, /No course terms are available/)

  renderInitialization(root, { status: 'error', error: { code: 'network-error', message: 'Connection failed.' } })
  assert.match(root.innerHTML, /Connection failed/)
  assert.match(root.innerHTML, /Retry loading/)

  renderInitialization(root, { status: 'error', error: { code: 'invalid-glossary', message: 'Invalid module data.' } })
  assert.match(root.innerHTML, /could not be validated/)
  assert.doesNotMatch(root.innerHTML, /Retry loading/)
})
