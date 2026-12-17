import test from 'node:test'
import assert from 'node:assert/strict'
import { USER_GLOSSARY_KEY, createStorageSnapshot } from '../src/services/storage.js'
import { createEmptyPersonalGlossary, loadPersonalGlossary, savePersonalGlossary, validatePersonalGlossary } from '../src/services/personal-glossary.js'

const builtInModules = [{ id: 'course-1', title: 'Course module', sourceDocument: 'course.pdf' }]
const builtInTerms = [{ id: 'course-1:concept', moduleId: 'course-1', term: 'Course concept', definition: 'Course definition.' }]
const personalModule = { id: 'user-module:unique', title: 'My module', sourceDocument: 'user-created' }
const personalTerm = {
  id: 'user-concept:unique', moduleId: 'course-1', term: 'My concept', definition: 'My definition.', topicIds: [],
  source: { document: 'user-created', section: 'Personal glossary' },
}

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  }
}

test('loads a versioned personal glossary and permits personal concepts in course modules', () => {
  const dataset = { schemaVersion: 1, modules: [personalModule], terms: [personalTerm] }
  const result = validatePersonalGlossary(dataset, { builtInModules, builtInTerms })
  assert.equal(result.valid, true, result.errors.join('\n'))
  assert.equal(result.termCount, 1)
})

test('rejects duplicate module names, wrong namespaces, and unknown concept module references', () => {
  const invalid = {
    schemaVersion: 1,
    modules: [
      { id: 'wrong-id', title: 'Course module', sourceDocument: 'user-created' },
      { id: 'user-module:duplicate', title: ' Course   module ', sourceDocument: 'user-created' },
    ],
    terms: [{ ...personalTerm, id: 'wrong-term-id', moduleId: 'missing-module' }],
  }
  const result = validatePersonalGlossary(invalid, { builtInModules, builtInTerms })
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((error) => error.includes('duplicates an existing module name')))
  assert.ok(result.errors.some((error) => error.includes('namespace')))
  assert.ok(result.errors.some((error) => error.includes('built-in or personal module')))
})

test('preserves a previously saved personal module whose title matches a newly added course module', () => {
  const legacyModule = { id: 'user-module:legacy', title: 'Course module', sourceDocument: 'user-created' }
  const dataset = { schemaVersion: 1, modules: [legacyModule], terms: [] }
  const storage = memoryStorage({ [USER_GLOSSARY_KEY]: JSON.stringify(dataset) })
  const loaded = loadPersonalGlossary({ builtInModules, builtInTerms, getStorage: () => storage })
  assert.equal(loaded.writable, true)
  assert.deepEqual(loaded.modules, [legacyModule])
  assert.equal(storage.getItem(USER_GLOSSARY_KEY), JSON.stringify(dataset))
})

test('saves only valid personal JSON under its dedicated LocalStorage key', () => {
  const storage = memoryStorage()
  const dataset = { schemaVersion: 1, modules: [personalModule], terms: [personalTerm] }
  const snapshot = createStorageSnapshot(USER_GLOSSARY_KEY)
  loadPersonalGlossary({ builtInModules, builtInTerms, getStorage: () => storage, snapshot })
  assert.deepEqual(savePersonalGlossary(dataset, { builtInModules, builtInTerms, getStorage: () => storage, snapshot }), { ok: true })
  assert.equal(USER_GLOSSARY_KEY, 'architects-pocket:user-glossary:v1')
  assert.deepEqual(JSON.parse(storage.getItem(USER_GLOSSARY_KEY)), dataset)
})

test('preserves corrupt personal bytes and makes authoring read-only', () => {
  const storage = memoryStorage({ [USER_GLOSSARY_KEY]: '{broken' })
  const loaded = loadPersonalGlossary({ builtInModules, builtInTerms, getStorage: () => storage })
  assert.equal(loaded.writable, false)
  assert.equal(loaded.error, 'invalid-json')
  assert.equal(storage.getItem(USER_GLOSSARY_KEY), '{broken')
  assert.deepEqual(loaded.dataset, createEmptyPersonalGlossary())
})

test('does not claim persistence when LocalStorage writes fail', () => {
  const dataset = { schemaVersion: 1, modules: [personalModule], terms: [personalTerm] }
  const storage = { getItem() { return null }, setItem() { throw new Error('quota') } }
  const snapshot = createStorageSnapshot(USER_GLOSSARY_KEY)
  loadPersonalGlossary({ builtInModules, builtInTerms, getStorage: () => storage, snapshot })
  const result = savePersonalGlossary(dataset, { builtInModules, builtInTerms, getStorage: () => storage, snapshot })
  assert.deepEqual(result, { ok: false, error: 'storage-write-failed' })
})
