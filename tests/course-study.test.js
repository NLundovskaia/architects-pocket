import test from 'node:test'
import assert from 'node:assert/strict'
import { createAppStore } from '../src/state/app-state.js'
import { validateGlossaryDatasets } from '../src/services/glossary-validation.js'
import module01 from '../src/data/module-01.json' with { type: 'json' }
import module02 from '../src/data/module-02.json' with { type: 'json' }
import module03 from '../src/data/module-03.json' with { type: 'json' }
import module04 from '../src/data/module-04.json' with { type: 'json' }
import module05 from '../src/data/module-05.json' with { type: 'json' }

const datasets = [module01, module02, module03, module04, module05]
const validation = validateGlossaryDatasets(datasets)
const modules = datasets.flatMap((dataset) => dataset.modules)
const terms = datasets.flatMap((dataset) => dataset.terms)

test('demo State Manager exposes all 20 validated concepts and module metadata', () => {
  assert.equal(validation.valid, true)
  const store = createAppStore({ terms, modules })
  assert.equal(store.getVisibleTerms().length, 20)
  assert.deepEqual(store.getModules().map((module) => module.title), [
    'Architecture Foundations',
    'Quality Attributes',
    'Integration Patterns',
    'Data and Persistence',
    'Delivery and Operations',
  ])
})

test('course module selection returns the expected counts for all five modules', () => {
  const store = createAppStore({ terms, modules })
  for (const [moduleId, expected] of [['module-01', 4], ['module-02', 4], ['module-03', 4], ['module-04', 4], ['module-05', 4]]) {
    assert.deepEqual(store.setModule(moduleId), { ok: true })
    assert.equal(store.getVisibleTerms().length, expected)
    assert.equal(store.getSelectedModuleProgress().total, expected)
    assert.equal(store.getCurrentTerm().moduleId, moduleId)
  }
  store.setModule('all')
  assert.equal(store.getVisibleTerms().length, 20)
  assert.equal(store.getSelectedModuleProgress(), null)
})

test('course search combines with module selection and handles no matches', () => {
  const store = createAppStore({ terms, modules })
  store.setModule('module-01')
  store.setQuery('system boundary')
  assert.deepEqual(store.getVisibleTerms().map((term) => term.id), ['module-01:system-boundary'])
  store.setQuery('not-in-demo-data')
  assert.deepEqual(store.getVisibleTerms(), [])
  assert.equal(store.getCurrentTerm(), null)
  store.setModule('module-02')
  store.setQuery('graceful degradation')
  assert.deepEqual(store.getVisibleTerms().map((term) => term.term), ['Graceful degradation'])
})

test('course progress remains global while selected-module progress is separate', () => {
  const store = createAppStore({ terms, modules })
  const firstTerm = terms[0]
  store.setLearningStatus(firstTerm.id, 'mastered')
  store.setModule('module-02')
  assert.equal(store.getProgress().total, 20)
  assert.equal(store.getProgress().mastered, 1)
  assert.equal(store.getSelectedModuleProgress().total, 4)
  assert.equal(store.getSelectedModuleProgress().mastered, 0)
  store.setModule('module-01')
  assert.equal(store.getSelectedModuleProgress().mastered, 1)
})

test('Home is the default view; module/all actions enter Study and Back returns Home', () => {
  const savedSessions = []
  const store = createAppStore({ terms, modules, persistSession: (session) => { savedSessions.push(session); return { ok: true } } })
  assert.equal(store.getState().view, 'home')
  assert.deepEqual(store.startModule('module-02'), { ok: true })
  assert.equal(store.getState().view, 'study')
  assert.equal(store.getState().selectedModuleId, 'module-02')
  assert.equal(store.getVisibleTerms().length, 4)
  assert.deepEqual(store.showHome(), { ok: true })
  assert.equal(store.getState().view, 'home')
  assert.deepEqual(store.startAll(), { ok: true })
  assert.equal(store.getState().selectedModuleId, 'all')
  assert.equal(store.getVisibleTerms().length, 20)
  assert.ok(savedSessions.length >= 2)
})

test('continue learning restores a valid saved module and term', () => {
  const store = createAppStore({ terms, modules, initialSession: { moduleId: 'module-02', termId: terms[5].id } })
  assert.equal(store.hasResumePosition(), true)
  assert.deepEqual(store.continueStudy(), { ok: true })
  assert.equal(store.getState().view, 'study')
  assert.equal(store.getState().selectedModuleId, 'module-02')
  assert.equal(store.getCurrentTerm().id, terms[5].id)
})

test('Continue learning uses the latest persisted card position', () => {
  const saved = []
  const store = createAppStore({ terms, modules, persistSession: (session) => { saved.push(session); return { ok: true } } })
  store.startModule('module-01')
  store.navigate(5)
  const expectedTermId = store.getCurrentTerm().id
  store.showHome()
  assert.equal(saved.at(-1).termId, expectedTermId)
  store.continueStudy()
  assert.equal(store.getCurrentTerm().id, expectedTermId)
})

test('search clearing restores the pre-search card without saving search result positions', () => {
  const sessions = []
  const store = createAppStore({ terms, modules, persistSession: (session) => { sessions.push(session); return { ok: true } } })
  store.startModule('module-01')
  store.navigate(1)
  const previous = store.getCurrentTerm().id
  sessions.length = 0

  store.setQuery('system boundary')
  assert.equal(store.getCurrentTerm().term, 'System boundary')
  assert.equal(sessions.length, 0)
  store.setQuery('')
  assert.equal(store.getCurrentTerm().id, previous)
  assert.equal(store.getState().cardFlipped, false)
  assert.equal(sessions.at(-1).termId, previous)

  store.setQuery('system boundary')
  store.setModule('module-02')
  store.setQuery('')
  assert.equal(store.getCurrentTerm().moduleId, 'module-02')
  assert.equal(store.getVisibleTerms().every((term) => term.moduleId === 'module-02'), true)
})

test('searching and clearing search do not change authoritative learning status or progress', () => {
  const store = createAppStore({ terms, modules, initialStatuses: { [terms[0].id]: 'mastered' } })
  const statusesBefore = store.getState().statuses
  const progressBefore = store.getProgress()
  store.startAll()
  store.navigate(2)
  store.setQuery('system boundary')
  store.setQuery('')
  assert.deepEqual(store.getState().statuses, statusesBefore)
  assert.deepEqual(store.getProgress(), progressBefore)
})

test('invalid saved resume positions are ignored and cannot start Continue learning', () => {
  const store = createAppStore({ terms, modules, initialSession: { moduleId: 'module-99', termId: 'missing' } })
  assert.equal(store.hasResumePosition(), false)
  assert.deepEqual(store.continueStudy(), { ok: false, error: 'no-resume-position' })
  assert.equal(store.getState().view, 'home')
})

test('returning Home clears transient search and browser-forward restores the latest valid study position', () => {
  const store = createAppStore({ terms, modules })
  store.startModule('module-01')
  store.navigate(2)
  const lastPosition = store.getCurrentTerm().id
  store.setQuery('system boundary')
  store.showHome()
  assert.equal(store.getState().searchQuery, '')
  assert.equal(store.getState().sessionPosition.termId, lastPosition)
  assert.equal(store.showStudy().ok, true)
  assert.equal(store.getCurrentTerm().id, lastPosition)
  assert.equal(store.getState().searchQuery, '')
})
