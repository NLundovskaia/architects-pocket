import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzeGlossaryDuplicates, validateGlossaryDatasets } from '../src/services/glossary-validation.js'
import module01 from '../src/data/module-01.json' with { type: 'json' }
import module02 from '../src/data/module-02.json' with { type: 'json' }
import module03 from '../src/data/module-03.json' with { type: 'json' }
import module04 from '../src/data/module-04.json' with { type: 'json' }
import module05 from '../src/data/module-05.json' with { type: 'json' }

function dataset({ moduleId = 'module-a', document = 'module-a.pdf', terms = [] } = {}) {
  return {
    schemaVersion: 1,
    modules: [{ id: moduleId, title: 'Example module', sourceDocument: document }],
    terms: terms.map((term, index) => ({
      id: term.id ?? `${moduleId}:term:p1:${index + 1}`,
      moduleId,
      term: term.term ?? `Term ${index + 1}`,
      definition: term.definition ?? `Definition ${index + 1}`,
      topicIds: term.topicIds ?? [],
      source: term.source ?? { document, page: 1, section: 'Glossary' },
    })),
  }
}

test('valid datasets pass the glossary contract with source provenance', () => {
  const result = validateGlossaryDatasets([dataset({ terms: [{ term: 'System', definition: 'A source definition.' }] })])
  assert.equal(result.valid, true)
  assert.deepEqual(result.errors, [])
  assert.equal(result.termCount, 1)
})

test('schema version, required data types, source fields, and module references are validated', () => {
  const invalid = dataset({ terms: [{ term: 'System', definition: 'Definition' }] })
  invalid.schemaVersion = 2
  invalid.terms[0].moduleId = 'unknown'
  invalid.terms[0].source.page = 0
  invalid.terms[0].topicIds = 'not-an-array'
  const result = validateGlossaryDatasets([invalid])
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((error) => error.includes('schemaVersion')))
  assert.ok(result.errors.some((error) => error.includes('moduleId')))
  assert.ok(result.errors.some((error) => error.includes('source.page')))
  assert.ok(result.errors.some((error) => error.includes('topicIds')))
})

test('empty terms and definitions are rejected', () => {
  const invalid = dataset({ terms: [{ term: '  ', definition: '' }] })
  const result = validateGlossaryDatasets([invalid])
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((error) => error.includes('.term must be a non-empty string')))
  assert.ok(result.errors.some((error) => error.includes('.definition must be a non-empty string')))
})

test('term IDs must be unique across separate module datasets', () => {
  const first = dataset({ moduleId: 'module-a', document: 'a.pdf', terms: [{ id: 'shared-id', term: 'A', definition: 'A definition' }] })
  const second = dataset({ moduleId: 'module-b', document: 'b.pdf', terms: [{ id: 'shared-id', term: 'B', definition: 'B definition' }] })
  const result = validateGlossaryDatasets([first, second])
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((error) => error.includes('duplicates term ID')))
})

test('module IDs must be unique across datasets', () => {
  const first = dataset({ moduleId: 'module-a' })
  const second = dataset({ moduleId: 'module-a', document: 'another.pdf' })
  const result = validateGlossaryDatasets([first, second])
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((error) => error.includes('duplicates a module in another dataset')))
})

test('source document must match the referenced module provenance', () => {
  const invalid = dataset({ terms: [{ term: 'System', definition: 'Definition', source: { document: 'wrong.pdf', page: 1 } }] })
  const result = validateGlossaryDatasets([invalid])
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((error) => error.includes('source.document does not match')))
})

test('duplicate analysis preserves identical and differing source-specific entries', () => {
  const terms = [
    { id: 'module-a:x', term: 'Systems thinking', definition: 'Same definition.', moduleId: 'module-a', source: { document: 'a.pdf', page: 1 } },
    { id: 'module-b:x', term: 'Systems thinking', definition: 'Different definition.', moduleId: 'module-b', source: { document: 'b.pdf', page: 4 } },
    { id: 'module-c:x', term: '  systems   thinking ', definition: 'Same definition.', moduleId: 'module-c', source: { document: 'c.pdf', page: 2 } },
  ]
  const report = analyzeGlossaryDuplicates(terms)
  assert.equal(report.duplicateGroups.length, 1)
  assert.equal(report.duplicateGroups[0].definitionsDiffer, true)
  assert.equal(report.duplicateGroups[0].terms.length, 3)
  assert.equal(report.potentialVariants.length, 0)
})

test('potential punctuation or capitalization variants are reported separately', () => {
  const report = analyzeGlossaryDuplicates([
    { id: 'a', term: 'Client-server', definition: 'One.', moduleId: 'a', source: { document: 'a.pdf', page: 1 } },
    { id: 'b', term: 'client server', definition: 'Two.', moduleId: 'b', source: { document: 'b.pdf', page: 1 } },
  ])
  assert.equal(report.duplicateGroups.length, 0)
  assert.equal(report.potentialVariants.length, 1)
})

test('non-array input is rejected with a structural error', () => {
  assert.deepEqual(validateGlossaryDatasets(null), { valid: false, errors: ['Datasets must be an array.'], termCount: 0 })
})

test('all checked-in demo datasets validate with the expected module entries', () => {
  const datasets = [module01, module02, module03, module04, module05]
  const result = validateGlossaryDatasets(datasets)
  assert.equal(result.valid, true, result.errors.join('\n'))
  assert.deepEqual(datasets.map((entry) => entry.terms.length), [4, 4, 4, 4, 4])
  assert.equal(result.termCount, 20)
  assert.equal(new Set(result.terms.map((term) => term.id)).size, 20)
  for (const term of result.terms) {
    assert.ok(term.source.page >= 1)
    assert.equal(term.source.document, datasets.find((dataset) => dataset.modules[0].id === term.moduleId).modules[0].sourceDocument)
  }
})

test('demo datasets do not introduce unintended duplicate terms or spelling variants', () => {
  const result = validateGlossaryDatasets([module01, module02, module03, module04, module05])
  const duplicates = analyzeGlossaryDuplicates(result.terms)
  assert.deepEqual(duplicates.duplicateGroups, [])
  assert.deepEqual(duplicates.potentialVariants, [])
})
