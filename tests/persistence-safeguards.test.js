import test from 'node:test'
import assert from 'node:assert/strict'
import { createAppStore } from '../src/state/app-state.js'
import { renderApp } from '../src/ui/render.js'
import { createEmptyPersonalGlossary, loadPersonalGlossary, savePersonalGlossary } from '../src/services/personal-glossary.js'
import { LEARNING_PROGRESS_KEY, STUDY_SESSION_KEY, USER_GLOSSARY_KEY, createStorageSnapshot, readProgress, writeProgress, readStudySession, writeStudySession } from '../src/services/storage.js'

function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) }
}
const modules = [{ id: 'm1', title: 'Course', sourceDocument: 'course.pdf' }]
const terms = [
  { id: 'a', moduleId: 'm1', term: 'A', definition: 'A definition', topicIds: [], source: { document: 'course.pdf', page: 1 } },
  { id: 'b', moduleId: 'm1', term: 'B', definition: 'B definition', topicIds: [], source: { document: 'course.pdf', page: 1 } },
]
const personalModule = { id: 'user-module:one', title: 'Personal', sourceDocument: 'user-created', extra: { note: 'keep' } }
const personalTerm = { id: 'user-concept:one', moduleId: 'm1', term: 'Own', definition: 'Own definition', topicIds: [], source: { document: 'user-created', section: 'Personal glossary', extra: 'keep' } }

function progressTab(storage) {
  const snapshot = createStorageSnapshot(LEARNING_PROGRESS_KEY)
  const getStorage = () => storage
  const options = { key: LEARNING_PROGRESS_KEY, validIds: ['a', 'b'], getStorage, snapshot }
  return { read: readProgress(options), save: (statuses) => writeProgress({ ...options, statuses }) }
}
function sessionTab(storage) {
  const snapshot = createStorageSnapshot(STUDY_SESSION_KEY)
  const options = { modules, terms, getStorage: () => storage, snapshot }
  return { read: readStudySession(options), save: (termId) => writeStudySession({ ...options, moduleId: 'm1', termId }) }
}
function personalTab(storage) {
  const snapshot = createStorageSnapshot(USER_GLOSSARY_KEY)
  const options = { builtInModules: modules, builtInTerms: terms, getStorage: () => storage, snapshot }
  return { read: loadPersonalGlossary(options), save: (dataset) => savePersonalGlossary(dataset, options) }
}

test('progress preserves unknown statuses and envelope fields across consecutive writes', () => {
  const original = { schemaVersion: 1, extra: { future: true }, statuses: { orphan: 'mastered', b: 'future-status', a: 'mastered' } }
  const storage = fakeStorage({ [LEARNING_PROGRESS_KEY]: JSON.stringify(original) })
  const tab = progressTab(storage)
  assert.deepEqual(tab.read.statuses, { a: 'mastered' })
  assert.equal(tab.read.warning, 'invalid-records-ignored')
  assert.equal(tab.save({ a: 'study-again' }).ok, true)
  assert.deepEqual(JSON.parse(storage.getItem(LEARNING_PROGRESS_KEY)), { ...original, statuses: { ...original.statuses, a: 'study-again' } })
  assert.equal(tab.save({ a: 'study-again', b: 'mastered' }).ok, true)
  assert.deepEqual(JSON.parse(storage.getItem(LEARNING_PROGRESS_KEY)).statuses, { orphan: 'mastered', b: 'mastered', a: 'study-again' })
})

test('stale tabs cannot sequentially overwrite newer progress, session or personal data', () => {
  const storage = fakeStorage()
  const p1 = progressTab(storage), p2 = progressTab(storage)
  const s1 = sessionTab(storage), s2 = sessionTab(storage)
  const g1 = personalTab(storage), g2 = personalTab(storage)
  assert.equal(p1.save({ a: 'mastered' }).ok, true)
  const progressBytes = storage.getItem(LEARNING_PROGRESS_KEY)
  assert.equal(p2.save({ b: 'study-again' }).error, 'storage-conflict')
  assert.equal(storage.getItem(LEARNING_PROGRESS_KEY), progressBytes)
  assert.equal(s1.save('a').ok, true)
  const sessionBytes = storage.getItem(STUDY_SESSION_KEY)
  assert.equal(s2.save('b').error, 'storage-conflict')
  assert.equal(storage.getItem(STUDY_SESSION_KEY), sessionBytes)
  assert.equal(g1.save({ ...g1.read.dataset, modules: [personalModule] }).ok, true)
  const personalBytes = storage.getItem(USER_GLOSSARY_KEY)
  assert.equal(g2.save({ ...g2.read.dataset, terms: [personalTerm] }).error, 'storage-conflict')
  assert.equal(storage.getItem(USER_GLOSSARY_KEY), personalBytes)
  assert.equal(g2.save({ ...g2.read.dataset, terms: [personalTerm] }).error, 'storage-conflict')
})

test('invalid reads, invalid session references and JSON null cannot authorize later writes', () => {
  const badProgress = '{bad'
  const badSession = JSON.stringify({ schemaVersion: 1, moduleId: 'removed-personal-module', termId: 'removed-personal-term', future: 1 })
  const storage = fakeStorage({ [LEARNING_PROGRESS_KEY]: badProgress, [STUDY_SESSION_KEY]: badSession, [USER_GLOSSARY_KEY]: 'null' })
  const p = progressTab(storage), s = sessionTab(storage), g = personalTab(storage)
  assert.equal(p.read.error, 'invalid-json')
  assert.equal(s.read.error, 'invalid-session-reference')
  assert.equal(g.read.error, 'invalid-personal-glossary')
  assert.equal(g.read.writable, false)
  assert.equal(p.save({ a: 'mastered' }).error, 'storage-read-required')
  assert.equal(s.save('a').error, 'storage-read-required')
  assert.equal(g.save(createEmptyPersonalGlossary()).error, 'storage-read-required')
  assert.equal(storage.getItem(LEARNING_PROGRESS_KEY), badProgress)
  assert.equal(storage.getItem(STUDY_SESSION_KEY), badSession)
  assert.equal(storage.getItem(USER_GLOSSARY_KEY), 'null')
})

test('failed initial reads and failed compare reads never write even if access recovers', () => {
  const storage = fakeStorage()
  let blocked = true, writes = 0
  const adapter = { getItem(key) { if (blocked) throw Error('blocked'); return storage.getItem(key) }, setItem(key, value) { writes++; storage.setItem(key, value) } }
  const p = progressTab(adapter), s = sessionTab(adapter), g = personalTab(adapter)
  assert.equal(p.read.error, 'storage-unavailable')
  assert.equal(s.read.error, 'storage-unavailable')
  assert.equal(g.read.writable, false)
  blocked = false
  assert.equal(p.save({ a: 'mastered' }).error, 'storage-read-required')
  assert.equal(s.save('a').error, 'storage-read-required')
  assert.equal(g.save(createEmptyPersonalGlossary()).error, 'storage-read-required')
  const next = progressTab(adapter)
  blocked = true
  assert.equal(next.save({ a: 'mastered' }).error, 'storage-write-failed')
  assert.equal(writes, 0)
})

test('session fields and personal records are preserved; destructive personal candidates are refused', () => {
  const session = { schemaVersion: 1, moduleId: 'm1', termId: 'a', future: { keep: true } }
  const dataset = { schemaVersion: 1, modules: [personalModule], terms: [personalTerm], future: { keep: true } }
  const storage = fakeStorage({ [STUDY_SESSION_KEY]: JSON.stringify(session), [USER_GLOSSARY_KEY]: JSON.stringify(dataset) })
  const s = sessionTab(storage), g = personalTab(storage)
  assert.equal(s.save('b').ok, true)
  assert.deepEqual(JSON.parse(storage.getItem(STUDY_SESSION_KEY)), { ...session, termId: 'b' })
  const bytes = storage.getItem(USER_GLOSSARY_KEY)
  assert.equal(g.save({ ...dataset, terms: [] }).error, 'personal-records-modified')
  assert.equal(g.save({ ...dataset, modules: [{ ...personalModule, title: 'Changed' }] }).error, 'personal-records-modified')
  assert.equal(g.save({ ...dataset, future: {} }).error, 'personal-records-modified')
  assert.equal(storage.getItem(USER_GLOSSARY_KEY), bytes)
  const added = { ...personalModule, id: 'user-module:two', title: 'Another' }
  assert.equal(g.save({ ...dataset, modules: [...dataset.modules, added] }).ok, true)
  assert.deepEqual(JSON.parse(storage.getItem(USER_GLOSSARY_KEY)), { ...dataset, modules: [personalModule, added] })
})

test('a stale personal store does not publish an unsaved module or hide the conflict', () => {
  const storage = fakeStorage()
  const first = personalTab(storage), stale = personalTab(storage)
  const store = createAppStore({ terms, modules, initialPersonalGlossary: stale.read.dataset, personalGlossaryWritable: stale.read.writable, persistPersonalGlossary: stale.save })
  assert.equal(first.save({ ...first.read.dataset, modules: [personalModule] }).ok, true)
  const bytes = storage.getItem(USER_GLOSSARY_KEY)
  assert.equal(store.createPersonalModule('Not saved').ok, false)
  assert.equal(store.getModules().length, 1)
  assert.match(store.getState().personalNotice, /another tab.*not saved/i)
  assert.equal(storage.getItem(USER_GLOSSARY_KEY), bytes)
})

test('unavailable personal data does not cause personal progress or its session reference to be deleted', () => {
  const progress = JSON.stringify({ schemaVersion: 1, statuses: { 'user-concept:one': 'mastered' } })
  const session = JSON.stringify({ schemaVersion: 1, moduleId: 'm1', termId: 'user-concept:one' })
  const storage = fakeStorage({ [USER_GLOSSARY_KEY]: '{invalid', [LEARNING_PROGRESS_KEY]: progress, [STUDY_SESSION_KEY]: session })
  const personal = personalTab(storage), p = progressTab(storage), s = sessionTab(storage)
  assert.equal(personal.read.writable, false)
  assert.equal(p.save({ a: 'mastered' }).ok, true)
  assert.equal(JSON.parse(storage.getItem(LEARNING_PROGRESS_KEY)).statuses['user-concept:one'], 'mastered')
  assert.equal(s.read.error, 'invalid-session-reference')
  assert.equal(s.save('a').error, 'storage-read-required')
  assert.equal(storage.getItem(STUDY_SESSION_KEY), session)
  assert.equal(storage.getItem(USER_GLOSSARY_KEY), '{invalid')
})

test('home reports unsaved progress and session changes after persistence failures', () => {
  const previousDocument = globalThis.document
  const notice = { textContent: '' }
  const personalNotice = { textContent: '', classList: { toggle() {} } }
  const container = { innerHTML: '', querySelector() { return null } }
  const root = { dataset: {}, innerHTML: '', contains() { return false }, querySelector(selector) {
    return selector === '[data-view-container]' ? container : selector === '[data-storage-notice]' ? notice : selector === '[data-personal-notice]' ? personalNotice : null
  } }
  globalThis.document = { activeElement: null, body: {} }
  try {
    const store = createAppStore({ terms, modules, persistStatuses: () => ({ ok: false, error: 'storage-conflict' }), persistSession: () => ({ ok: false, error: 'storage-conflict' }) })
    store.startAll()
    store.setLearningStatus('a', 'mastered')
    store.showHome()
    renderApp(root, store)
    assert.match(notice.textContent, /Progress changed in another tab/)
    assert.match(notice.textContent, /study position changed in another tab/)
    assert.match(notice.textContent, /not saved/)
  } finally {
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
  }
})

test('study reports unsaved progress, session and personal errors', () => {
  const previousDocument = globalThis.document
  const makeElement = () => ({ dataset: {}, style: {}, classList: { toggle() {} }, setAttribute() {}, querySelectorAll() { return [] }, querySelector() { return makeElement() }, append() {} })
  const elements = new Map()
  const getElement = (selector) => {
    if (!elements.has(selector)) elements.set(selector, makeElement())
    return elements.get(selector)
  }
  getElement('[data-card-scene]').dataset.termId = 'a'
  const root = { dataset: {}, innerHTML: '', contains() { return false }, querySelector: getElement, querySelectorAll() { return [] } }
  globalThis.document = { activeElement: null, body: {}, createElement: makeElement }
  try {
    const store = createAppStore({ terms, modules, persistStatuses: () => ({ ok: false, error: 'storage-conflict' }), persistSession: () => ({ ok: false, error: 'storage-conflict' }) })
    store.reportPersonalNotice('Personal glossary changed in another tab. The module was not saved.')
    store.startAll()
    store.setLearningStatus('a', 'mastered')
    renderApp(root, store)
    assert.match(getElement('[data-persistence-notice]').innerHTML, /Progress changed in another tab/)
    assert.match(getElement('[data-storage-notice]').textContent, /study position changed in another tab/)
    assert.match(getElement('[data-storage-notice]').textContent, /Personal glossary changed in another tab/)
  } finally {
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
  }
})
