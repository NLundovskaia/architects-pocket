import test from 'node:test'
import assert from 'node:assert/strict'
import { DEMO_PROGRESS_KEY, LEARNING_PROGRESS_KEY, STUDY_SESSION_KEY, createStorageSnapshot, readProgress, readStudySession, writeProgress, writeStudySession } from '../src/services/storage.js'

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    data,
  }
}

test('progress round-trips using the isolated demo key', () => {
  const storage = memoryStorage()
  const statuses = { 'demo:a': 'mastered' }
  const snapshot = createStorageSnapshot(DEMO_PROGRESS_KEY)
  readProgress({ validIds: ['demo:a'], getStorage: () => storage, snapshot })
  assert.deepEqual(writeProgress({ statuses, validIds: ['demo:a'], getStorage: () => storage, snapshot }), { ok: true })
  assert.equal(storage.data.has(DEMO_PROGRESS_KEY), true)
  assert.deepEqual(readProgress({ validIds: ['demo:a'], getStorage: () => storage }), { ok: true, statuses })
})

test('invalid JSON and unavailable storage are reported without throwing', () => {
  const malformed = memoryStorage({ [DEMO_PROGRESS_KEY]: '{not json' })
  assert.deepEqual(readProgress({ validIds: ['demo:a'], getStorage: () => malformed }), { ok: false, statuses: {}, error: 'invalid-json' })
  assert.deepEqual(readProgress({ validIds: [], getStorage: () => { throw new Error('blocked') } }), { ok: false, statuses: {}, error: 'storage-unavailable' })
})

test('invalid IDs and statuses are ignored on read and rejected on write', () => {
  const storage = memoryStorage({ [DEMO_PROGRESS_KEY]: JSON.stringify({ schemaVersion: 1, statuses: { 'demo:a': 'mastered', orphan: 'mastered', 'demo:b': 'wrong' } }) })
  assert.deepEqual(readProgress({ validIds: ['demo:a'], getStorage: () => storage }), {
    ok: true, statuses: { 'demo:a': 'mastered' }, warning: 'invalid-records-ignored',
  })
  assert.deepEqual(writeProgress({ statuses: { orphan: 'mastered' }, validIds: ['demo:a'], getStorage: () => storage }), { ok: false, error: 'invalid-progress' })
})

test('storage write failures return an explicit failure', () => {
  const brokenStorage = { getItem() { return null }, setItem() { throw new Error('quota exceeded') } }
  const snapshot = createStorageSnapshot(DEMO_PROGRESS_KEY)
  readProgress({ validIds: ['demo:a'], getStorage: () => brokenStorage, snapshot })
  assert.deepEqual(writeProgress({ statuses: { 'demo:a': 'mastered' }, validIds: ['demo:a'], getStorage: () => brokenStorage, snapshot }), { ok: false, error: 'storage-write-failed' })
})

test('course progress writes use their own key and never overwrite demo progress', () => {
  const storage = memoryStorage({ [DEMO_PROGRESS_KEY]: JSON.stringify({ schemaVersion: 1, statuses: { 'demo:a': 'study-again' } }) })
  const snapshot = createStorageSnapshot(LEARNING_PROGRESS_KEY)
  readProgress({ key: LEARNING_PROGRESS_KEY, validIds: ['module-01:term:p1:1'], getStorage: () => storage, snapshot })
  assert.deepEqual(writeProgress({
    key: LEARNING_PROGRESS_KEY,
    statuses: { 'module-01:term:p1:1': 'mastered' },
    validIds: ['module-01:term:p1:1'],
    getStorage: () => storage,
    snapshot,
  }), { ok: true })

  assert.equal(storage.data.has(LEARNING_PROGRESS_KEY), true)
  assert.deepEqual(readProgress({ validIds: ['demo:a'], getStorage: () => storage }), {
    ok: true, statuses: { 'demo:a': 'study-again' },
  })
  assert.deepEqual(readProgress({
    key: LEARNING_PROGRESS_KEY,
    validIds: ['module-01:term:p1:1'],
    getStorage: () => storage,
  }), { ok: true, statuses: { 'module-01:term:p1:1': 'mastered' } })
})

test('study session stores only a validated module and term reference', () => {
  const storage = memoryStorage()
  const modules = [{ id: 'module-01' }]
  const terms = [{ id: 'term-a', moduleId: 'module-01' }]
  const snapshot = createStorageSnapshot(STUDY_SESSION_KEY)
  readStudySession({ modules, terms, getStorage: () => storage, snapshot })
  assert.deepEqual(writeStudySession({ moduleId: 'module-01', termId: 'term-a', modules, terms, getStorage: () => storage, snapshot }), { ok: true })
  assert.deepEqual(JSON.parse(storage.data.get(STUDY_SESSION_KEY)), { schemaVersion: 1, moduleId: 'module-01', termId: 'term-a' })
  assert.deepEqual(readStudySession({ modules, terms, getStorage: () => storage }), { ok: true, session: { moduleId: 'module-01', termId: 'term-a' } })
})

test('missing, corrupt, and outdated study sessions are handled safely', () => {
  const modules = [{ id: 'module-01' }]
  const terms = [{ id: 'term-a', moduleId: 'module-01' }]
  const storage = memoryStorage()
  assert.deepEqual(readStudySession({ modules, terms, getStorage: () => storage }), { ok: true, session: null })
  storage.data.set(STUDY_SESSION_KEY, '{bad json')
  assert.deepEqual(readStudySession({ modules, terms, getStorage: () => storage }), { ok: false, session: null, error: 'invalid-session-json' })
  storage.data.set(STUDY_SESSION_KEY, JSON.stringify({ schemaVersion: 1, moduleId: 'module-old', termId: 'gone' }))
  assert.deepEqual(readStudySession({ modules, terms, getStorage: () => storage }), { ok: false, session: null, error: 'invalid-session-reference' })
})

test('invalid session writes and unavailable session storage return explicit errors', () => {
  assert.deepEqual(writeStudySession({ moduleId: 'module-01', termId: 'missing', modules: [{ id: 'module-01' }], terms: [] }), { ok: false, error: 'invalid-session-reference' })
  assert.deepEqual(readStudySession({ modules: [], terms: [], getStorage: () => { throw new Error('blocked') } }), { ok: false, session: null, error: 'storage-unavailable' })
  const modules = [{ id: 'module-01' }]
  const terms = [{ id: 'term-a', moduleId: 'module-01' }]
  const storage = { getItem() { return null }, setItem() { throw new Error('quota') } }
  const snapshot = createStorageSnapshot(STUDY_SESSION_KEY)
  readStudySession({ modules, terms, getStorage: () => storage, snapshot })
  assert.deepEqual(writeStudySession({ moduleId: 'module-01', termId: 'term-a', modules, terms, getStorage: () => storage, snapshot }), { ok: false, error: 'session-write-failed' })
})
