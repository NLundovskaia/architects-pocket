import test from 'node:test'
import assert from 'node:assert/strict'
import { createAppStore } from '../src/state/app-state.js'

const courseModules = [{ id: 'course-module', title: 'Course module', sourceDocument: 'course.pdf' }]
const courseTerms = [{
  id: 'course:term', moduleId: 'course-module', term: 'Existing concept', definition: 'Course definition.', topicIds: [],
  source: { document: 'course.pdf', page: 1, section: 'Glossary' },
}]

function makeStore(overrides = {}) {
  const saved = []
  const store = createAppStore({
    terms: courseTerms,
    modules: courseModules,
    personalGlossaryWritable: true,
    persistPersonalGlossary: (dataset) => { saved.push(structuredClone(dataset)); return { ok: true } },
    ...overrides,
  })
  return { store, saved }
}

test('creates and persists a personal module before publishing it to the store', () => {
  const { store, saved } = makeStore()
  let notifications = 0
  store.subscribe(() => { notifications += 1 })
  const result = store.createPersonalModule('  My   module  ')
  assert.equal(result.ok, true)
  assert.match(result.module.id, /^user-module:/)
  assert.equal(result.module.title, 'My module')
  assert.equal(store.getModules().at(-1).id, result.module.id)
  assert.equal(saved.length, 1)
  assert.equal(saved[0].modules[0].id, result.module.id)
  assert.equal(notifications, 1)
})

test('rejects duplicate module names and leaves collections unchanged if persistence fails', () => {
  const { store } = makeStore({ persistPersonalGlossary: () => ({ ok: false, error: 'storage-write-failed' }) })
  assert.equal(store.createPersonalModule('Course module').ok, false)
  assert.equal(store.createPersonalModule('New module').ok, false)
  assert.equal(store.getModules().length, 1)
  assert.equal(store.getState().homeRevision, 0)
})

test('creates personal concepts with stable namespaced IDs and derived progress', () => {
  const { store, saved } = makeStore()
  const created = store.createPersonalConcept({ moduleId: 'course-module', term: 'Personal idea', definition: 'A useful definition.' })
  assert.equal(created.ok, true)
  assert.match(created.concept.id, /^user-concept:/)
  assert.equal(created.concept.source.document, 'user-created')
  assert.equal(store.getProgress().total, 2)
  assert.equal(saved[0].terms[0].id, created.concept.id)
})

test('rejects exact duplicate concepts and requires confirmation for a conflicting definition', () => {
  const { store, saved } = makeStore()
  assert.equal(store.createPersonalConcept({ moduleId: 'course-module', term: 'Existing concept', definition: 'Course definition.' }).ok, false)
  const conflict = store.createPersonalConcept({ moduleId: 'course-module', term: 'Existing concept', definition: 'A personal definition.' })
  assert.equal(conflict.error, 'confirmation-required')
  assert.equal(saved.length, 0)
  const confirmed = store.createPersonalConcept({ moduleId: 'course-module', term: 'Existing concept', definition: 'A personal definition.', confirmDifferentDefinition: true })
  assert.equal(confirmed.ok, true)
  assert.equal(store.getProgress().total, 2)
})

test('keeps new personal concepts uncommitted after a failed storage write', () => {
  const { store } = makeStore({ persistPersonalGlossary: () => ({ ok: false, error: 'storage-write-failed' }) })
  assert.equal(store.createPersonalConcept({ moduleId: 'course-module', term: 'Not saved', definition: 'No change should be made.' }).ok, false)
  assert.equal(store.getProgress().total, 1)
  assert.equal(store.getState().personalNoticeError, true)
})

test('read-only personal storage prevents changes', () => {
  const { store } = makeStore({ personalGlossaryWritable: false })
  assert.equal(store.createPersonalModule('Unavailable').ok, false)
  assert.equal(store.createPersonalConcept({ moduleId: 'course-module', term: 'Unavailable', definition: 'Unavailable.' }).ok, false)
  assert.equal(store.getProgress().total, 1)
})
