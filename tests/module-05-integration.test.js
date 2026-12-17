import test from 'node:test'
import assert from 'node:assert/strict'
import { createAppStore } from '../src/state/app-state.js'
import { analyzeGlossaryDuplicates, validateGlossaryDatasets } from '../src/services/glossary-validation.js'
import { LEARNING_PROGRESS_KEY, USER_GLOSSARY_KEY, createStorageSnapshot, readProgress, writeProgress } from '../src/services/storage.js'
import { loadPersonalGlossary } from '../src/services/personal-glossary.js'
import module01 from '../src/data/module-01.json' with { type: 'json' }
import module02 from '../src/data/module-02.json' with { type: 'json' }
import module03 from '../src/data/module-03.json' with { type: 'json' }
import module04 from '../src/data/module-04.json' with { type: 'json' }
import module05 from '../src/data/module-05.json' with { type: 'json' }

const datasets = [module01, module02, module03, module04, module05]
const courseModules = datasets.flatMap((dataset) => dataset.modules)
const courseTerms = datasets.flatMap((dataset) => dataset.terms)

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return { values, getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) }
}

test('Module 05 contains four independently authored demonstration concepts', () => {
  const dataset = module05
  assert.equal(dataset.modules[0].id, 'module-05')
  assert.equal(dataset.modules[0].title, 'Delivery and Operations')
  assert.equal(dataset.terms.length, 4)
  assert.equal(new Set(dataset.terms.map((term) => term.id)).size, 4)
  assert.ok(dataset.terms.every((term) => term.source.document === 'portfolio-demo-module-05.json'))
})

test('all five demo datasets validate and contain no unintended duplicate records', () => {
  const result = validateGlossaryDatasets(datasets)
  assert.equal(result.valid, true, result.errors.join('\n'))
  assert.equal(result.termCount, 20)
  assert.equal(new Set(result.terms.map((term) => term.id)).size, 20)
  const duplicates = analyzeGlossaryDuplicates(result.terms)
  assert.equal(duplicates.duplicateGroups.length, 0)
  assert.equal(duplicates.potentialVariants.length, 0)
})

test('Module 05 study and New concept actions work with persisted progress and personal content', () => {
  const personalDataset = {
    schemaVersion: 1,
    modules: [{ id: 'user-module:existing', title: 'My existing module', sourceDocument: 'user-created' }],
    terms: [{
      id: 'user-concept:existing', moduleId: 'module-01', term: 'My saved concept', definition: 'A saved personal definition.', topicIds: [],
      source: { document: 'user-created', section: 'Personal glossary' },
    }],
  }
  const storage = memoryStorage({ [USER_GLOSSARY_KEY]: JSON.stringify(personalDataset) })
  const personal = loadPersonalGlossary({ builtInModules: courseModules, builtInTerms: courseTerms, getStorage: () => storage })
  assert.equal(personal.writable, true)
  assert.deepEqual(personal.dataset, personalDataset)

  const oldCourseId = module01.terms[0].id
  const oldPersonalId = personalDataset.terms[0].id
  const savedProgress = { schemaVersion: 1, statuses: { [oldCourseId]: 'mastered', [oldPersonalId]: 'study-again' }, extra: 'preserve' }
  storage.setItem(LEARNING_PROGRESS_KEY, JSON.stringify(savedProgress))
  const progressSnapshot = createStorageSnapshot(LEARNING_PROGRESS_KEY)
  const validIds = [...courseTerms.map((term) => term.id), ...personal.terms.map((term) => term.id)]
  const progress = readProgress({ key: LEARNING_PROGRESS_KEY, validIds, getStorage: () => storage, snapshot: progressSnapshot })
  assert.deepEqual(progress.statuses, { [oldCourseId]: 'mastered', [oldPersonalId]: 'study-again' })

  const allModules = [...courseModules, ...personal.modules]
  const allTerms = [...courseTerms, ...personal.terms]
  const store = createAppStore({
    terms: allTerms,
    modules: allModules,
    initialStatuses: progress.statuses,
    personalGlossaryWritable: true,
    initialPersonalGlossary: personal.dataset,
    persistPersonalGlossary: () => ({ ok: true }),
  })
  assert.equal(store.getProgress().total, 21)
  assert.equal(store.getProgress().mastered, 1)
  assert.equal(store.getProgress().studyAgain, 1)
  assert.equal(store.startModule('module-05').ok, true)
  assert.equal(store.getVisibleTerms().length, 4)
  assert.equal(store.showNewConcept('module-05').ok, true)
  assert.equal(store.getSelectedModule().title, 'Delivery and Operations')
  const created = store.createPersonalConcept({ moduleId: 'module-05', term: 'My Module 05 concept', definition: 'A locally authored addition.' })
  assert.equal(created.ok, true)
  assert.equal(created.concept.moduleId, 'module-05')
  assert.equal(store.setLearningStatus(created.concept.id, 'mastered').ok, true)
  assert.equal(store.getModuleProgress('module-05').total, 5)
  assert.equal(store.getProgress().total, 22)
  assert.equal(store.getProgress().mastered, 2)
  assert.equal(store.getState().statuses[oldCourseId], 'mastered')
  assert.equal(store.getState().statuses[oldPersonalId], 'study-again')
})

test('adding a Module 05 status does not overwrite prior progress fields or existing statuses', () => {
  const priorId = module01.terms[0].id
  const newId = module05.terms[0].id
  const storage = memoryStorage({
    [LEARNING_PROGRESS_KEY]: JSON.stringify({ schemaVersion: 1, statuses: { [priorId]: 'mastered' }, extension: { keep: true } }),
  })
  const snapshot = createStorageSnapshot(LEARNING_PROGRESS_KEY)
  const ids = [...courseTerms.map((term) => term.id)]
  const firstRead = readProgress({ key: LEARNING_PROGRESS_KEY, validIds: ids, getStorage: () => storage, snapshot })
  assert.equal(firstRead.statuses[priorId], 'mastered')
  assert.deepEqual(writeProgress({ key: LEARNING_PROGRESS_KEY, statuses: { ...firstRead.statuses, [newId]: 'study-again' }, validIds: ids, getStorage: () => storage, snapshot }), { ok: true })
  assert.deepEqual(JSON.parse(storage.getItem(LEARNING_PROGRESS_KEY)), {
    schemaVersion: 1,
    statuses: { [priorId]: 'mastered', [newId]: 'study-again' },
    extension: { keep: true },
  })
})
