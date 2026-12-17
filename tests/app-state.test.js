import test from 'node:test'
import assert from 'node:assert/strict'
import { createAppStore } from '../src/state/app-state.js'

const terms = [
  { id: 'demo:a', moduleId: 'module-a', term: 'Alpha concept', definition: 'First definition', topicIds: ['topic-a'] },
  { id: 'demo:b', moduleId: 'module-b', term: 'Beta concept', definition: 'Second definition', topicIds: ['topic-b'] },
]

test('status changes notify subscribers and derived progress stays consistent on repeats', () => {
  const persisted = []
  const store = createAppStore({ terms, persistStatuses: (statuses) => { persisted.push({ ...statuses }); return { ok: true } } })
  let notifications = 0
  store.subscribe(() => { notifications += 1 })

  assert.deepEqual(store.setLearningStatus('demo:a', 'mastered'), { ok: true })
  assert.equal(store.getProgress().mastered, 1)
  assert.equal(store.getProgress().remaining, 1)
  assert.equal(store.getProgress().percentage, 50)
  assert.deepEqual(store.setLearningStatus('demo:a', 'mastered'), { ok: true, unchanged: true })
  assert.equal(store.getProgress().mastered, 1)
  assert.equal(store.getProgress().percentage, 50)
  assert.equal(notifications, 1)
  assert.equal(persisted.length, 1)
})

test('unknown term IDs and statuses are rejected without changing state', () => {
  const store = createAppStore({ terms })
  assert.deepEqual(store.setLearningStatus('missing', 'mastered'), { ok: false, error: 'unknown-term' })
  assert.deepEqual(store.setLearningStatus('demo:a', 'unknown'), { ok: false, error: 'unknown-learning-status' })
  assert.equal(store.getProgress().mastered, 0)
})

test('empty datasets and empty filtered views are safe', () => {
  const store = createAppStore({ terms: [] })
  assert.equal(store.getCurrentTerm(), null)
  assert.equal(store.getProgress().percentage, 0)
  assert.ok(Number.isFinite(store.getProgress().percentage))
  assert.deepEqual(store.navigate(1), { ok: false, error: 'no-visible-terms' })
  store.setQuery('no match')
  assert.equal(store.getVisibleTerms().length, 0)
})

test('search and module filters update the visible card selection', () => {
  const store = createAppStore({ terms })
  store.setQuery('second definition')
  assert.deepEqual(store.getVisibleTerms().map((term) => term.id), ['demo:b'])
  assert.equal(store.getCurrentTerm().id, 'demo:b')
  store.setQuery('')
  store.setModule('module-a')
  assert.deepEqual(store.getVisibleTerms().map((term) => term.id), ['demo:a'])
})

test('module selection accepts a module ID and rejects an unknown module ID', () => {
  const store = createAppStore({
    terms,
    modules: [
      { id: 'module-a', title: 'Module A title', sourceDocument: 'a.pdf' },
      { id: 'module-b', title: 'Module B title', sourceDocument: 'b.pdf' },
    ],
  })
  assert.deepEqual(store.setModule('module-a'), { ok: true })
  assert.equal(store.getState().selectedModuleId, 'module-a')
  assert.deepEqual(store.getVisibleTerms().map((term) => term.id), ['demo:a'])
  assert.equal(store.getSelectedModule().title, 'Module A title')
  assert.deepEqual(store.setModule('missing-module'), { ok: false, error: 'unknown-module' })
  assert.equal(store.getState().selectedModuleId, 'module-a')
})

test('overall and selected-module progress remain distinct and statuses survive module changes', () => {
  const store = createAppStore({
    terms,
    modules: [
      { id: 'module-a', title: 'Module A', sourceDocument: 'a.pdf' },
      { id: 'module-b', title: 'Module B', sourceDocument: 'b.pdf' },
    ],
  })
  store.setLearningStatus('demo:a', 'mastered')
  assert.equal(store.getProgress().total, 2)
  assert.equal(store.getProgress().mastered, 1)
  assert.equal(store.getSelectedModuleProgress(), null)
  store.setModule('module-a')
  assert.deepEqual(store.getSelectedModuleProgress(), { total: 1, mastered: 1, remaining: 0, studyAgain: 0, percentage: 100 })
  store.setModule('module-b')
  assert.deepEqual(store.getSelectedModuleProgress(), { total: 1, mastered: 0, remaining: 1, studyAgain: 0, percentage: 0 })
  assert.equal(store.getState().statuses['demo:a'], 'mastered')
  assert.equal(store.getProgress().percentage, 50)
})

test('flip toggles transient orientation without changing status, progress, or persistence', () => {
  let persistenceCalls = 0
  const store = createAppStore({ terms, persistStatuses: () => { persistenceCalls += 1; return { ok: true } } })
  const beforeProgress = store.getProgress()

  assert.equal(store.getState().cardFlipped, false)
  assert.deepEqual(store.toggleCard(), { ok: true, cardFlipped: true })
  assert.equal(store.getState().cardFlipped, true)
  assert.deepEqual(store.toggleCard(), { ok: true, cardFlipped: false })
  assert.equal(store.getState().cardFlipped, false)
  assert.deepEqual(store.getState().statuses, {})
  assert.deepEqual(store.getProgress(), beforeProgress)
  assert.equal(persistenceCalls, 0)
})

test('navigating or changing the selected card resets orientation to the front', () => {
  const store = createAppStore({ terms })
  store.toggleCard()
  assert.equal(store.getState().cardFlipped, true)
  assert.deepEqual(store.navigate(1), { ok: true })
  assert.equal(store.getCurrentTerm().id, 'demo:b')
  assert.equal(store.getState().cardFlipped, false)

  store.toggleCard()
  assert.deepEqual(store.setCurrentTerm('demo:a'), { ok: true })
  assert.equal(store.getState().cardFlipped, false)
})

test('filter-driven selection changes reset orientation and empty stores cannot flip', () => {
  const store = createAppStore({ terms })
  store.toggleCard()
  store.setModule('module-b')
  assert.equal(store.getCurrentTerm().id, 'demo:b')
  assert.equal(store.getState().cardFlipped, false)

  const empty = createAppStore({ terms: [] })
  assert.deepEqual(empty.toggleCard(), { ok: false, error: 'no-current-term' })
  assert.equal(empty.getState().cardFlipped, false)
})

test('changing status under an unreviewed filter selects the next valid card and keeps its position valid', () => {
  const threeTerms = [
    ...terms,
    { id: 'demo:c', moduleId: 'module-a', term: 'Gamma concept', definition: 'Third definition', topicIds: ['topic-a'] },
  ]
  const store = createAppStore({ terms: threeTerms })
  store.setStatusFilter('unreviewed')
  store.toggleCard()

  assert.deepEqual(store.setLearningStatus('demo:a', 'mastered'), { ok: true })
  assert.equal(store.getCurrentTerm().id, 'demo:b')
  assert.equal(store.getState().cardFlipped, false)
  assert.deepEqual(store.getVisibleTerms().map((term) => term.id), ['demo:b', 'demo:c'])
  assert.equal(store.getVisibleTerms().findIndex((term) => term.id === store.getState().currentTermId), 0)

  store.setLearningStatus('demo:b', 'mastered')
  assert.equal(store.getCurrentTerm().id, 'demo:c')
  assert.equal(store.getVisibleTerms().findIndex((term) => term.id === store.getState().currentTermId), 0)

  store.setLearningStatus('demo:c', 'mastered')
  assert.equal(store.getCurrentTerm(), null)
  assert.deepEqual(store.getVisibleTerms(), [])
})

test('changing status under a mastered filter advances to a still-matching card', () => {
  const threeTerms = [
    ...terms,
    { id: 'demo:c', moduleId: 'module-a', term: 'Gamma concept', definition: 'Third definition', topicIds: ['topic-a'] },
  ]
  const store = createAppStore({ terms: threeTerms, initialStatuses: { 'demo:a': 'mastered', 'demo:b': 'mastered' } })
  store.setStatusFilter('mastered')
  store.toggleCard()
  store.setLearningStatus('demo:a', 'study-again')

  assert.equal(store.getCurrentTerm().id, 'demo:b')
  assert.equal(store.getState().cardFlipped, false)
  assert.deepEqual(store.getVisibleTerms().map((term) => term.id), ['demo:b'])
  assert.equal(store.getVisibleTerms().findIndex((term) => term.id === store.getState().currentTermId), 0)
})

test('state snapshots and nested glossary metadata cannot be mutated externally', () => {
  const inputTerms = [{
    id: 'demo:a', moduleId: 'module-a', term: 'Alpha concept', definition: 'First definition',
    topicIds: ['topic-a'], source: { document: 'demo-only', metadata: { pageLabels: ['one'] } },
  }]
  const store = createAppStore({ terms: inputTerms })
  const card = store.getCurrentTerm()
  const snapshot = store.getState()

  assert.equal(Object.isFrozen(snapshot), true)
  assert.equal(Object.isFrozen(snapshot.statuses), true)
  assert.equal(Object.isFrozen(snapshot.persistence), true)
  assert.equal(Object.isFrozen(card), true)
  assert.equal(Object.isFrozen(card.topicIds), true)
  assert.equal(Object.isFrozen(card.source.metadata.pageLabels), true)
  assert.throws(() => { card.source.metadata.pageLabels[0] = 'changed' }, TypeError)
  inputTerms[0].source.metadata.pageLabels[0] = 'input changed'
  assert.equal(store.getCurrentTerm().source.metadata.pageLabels[0], 'one')
})

test('persistence failures remain visible in state while the in-memory update is applied', () => {
  const store = createAppStore({ terms, persistStatuses: () => ({ ok: false, error: 'storage-write-failed' }) })
  assert.deepEqual(store.setLearningStatus('demo:a', 'mastered'), { ok: false, error: 'storage-write-failed' })
  assert.equal(store.getState().statuses['demo:a'], 'mastered')
  assert.equal(store.getState().persistence.ok, false)
  assert.equal(store.getProgress().mastered, 1)
})

test('a repeated action retries a prior failed persistence without changing derived counts', () => {
  let canSave = false
  let attempts = 0
  const store = createAppStore({
    terms,
    persistStatuses: () => {
      attempts += 1
      return canSave ? { ok: true } : { ok: false, error: 'storage-write-failed' }
    },
  })
  assert.equal(store.setLearningStatus('demo:a', 'mastered').ok, false)
  canSave = true
  assert.deepEqual(store.setLearningStatus('demo:a', 'mastered'), { ok: true, unchanged: true })
  assert.equal(store.getProgress().mastered, 1)
  assert.equal(store.getState().persistence.ok, true)
  assert.equal(attempts, 2)
})
