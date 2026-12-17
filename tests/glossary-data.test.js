import test from 'node:test'
import assert from 'node:assert/strict'
import { loadCourseGlossary } from '../src/services/glossary-data.js'
import module01 from '../src/data/module-01.json' with { type: 'json' }
import module02 from '../src/data/module-02.json' with { type: 'json' }
import module03 from '../src/data/module-03.json' with { type: 'json' }
import module04 from '../src/data/module-04.json' with { type: 'json' }
import module05 from '../src/data/module-05.json' with { type: 'json' }

const courseDatasets = [module01, module02, module03, module04, module05]

function response(dataset, { ok = true, status = 200, url = '' } = {}) {
  return { ok, status, url, json: async () => dataset }
}

test('loads all five relative demo files and returns validated modules and 20 concepts', async () => {
  const requested = []
  const result = await loadCourseGlossary({
    urls: [new URL('../data/module-01.json', import.meta.url), new URL('../data/module-02.json', import.meta.url), new URL('../data/module-03.json', import.meta.url), new URL('../data/module-04.json', import.meta.url), new URL('../data/module-05.json', import.meta.url)],
    fetchImpl: async (url) => {
      requested.push(url.pathname)
      const dataset = courseDatasets[requested.length - 1]
      return response(dataset, { url: String(url) })
    },
  })

  assert.equal(result.ok, true)
  assert.deepEqual(result.modules.map((module) => module.title), courseDatasets.map((dataset) => dataset.modules[0].title))
  assert.equal(result.terms.length, 20)
  assert.deepEqual(requested.map((path) => path.split('/').slice(-2).join('/')), [
    'data/module-01.json', 'data/module-02.json', 'data/module-03.json', 'data/module-04.json', 'data/module-05.json',
  ])
})

test('reports network and HTTP failures explicitly', async () => {
  const network = await loadCourseGlossary({ urls: [new URL('https://local.test/module.json')], fetchImpl: async () => { throw new Error('offline') } })
  assert.equal(network.ok, false)
  assert.equal(network.error.code, 'network-error')

  const http = await loadCourseGlossary({ urls: [new URL('https://local.test/module.json')], fetchImpl: async (url) => response(null, { ok: false, status: 404, url: String(url) }) })
  assert.equal(http.ok, false)
  assert.equal(http.error.code, 'http-error')
})

test('reports malformed JSON and structurally invalid course data', async () => {
  const malformed = await loadCourseGlossary({ urls: [new URL('https://local.test/module.json')], fetchImpl: async (url) => ({ ok: true, status: 200, url: String(url), json: async () => { throw new SyntaxError('bad json') } }) })
  assert.equal(malformed.ok, false)
  assert.equal(malformed.error.code, 'invalid-json')

  const invalid = structuredClone(module01)
  invalid.terms[0].moduleId = 'unknown-module'
  const rejected = await loadCourseGlossary({ urls: [new URL('https://local.test/module.json')], fetchImpl: async (url) => response(invalid, { url: String(url) }) })
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'invalid-glossary')
  assert.ok(rejected.error.details.some((detail) => detail.includes('moduleId')))
})

test('empty validated datasets return an explicit successful empty result', async () => {
  const empty = { schemaVersion: 1, modules: [{ id: 'empty', title: 'Empty module', sourceDocument: 'empty.pdf' }], terms: [] }
  const result = await loadCourseGlossary({ urls: [new URL('https://local.test/module.json')], fetchImpl: async (url) => response(empty, { url: String(url) }) })
  assert.deepEqual(result, { ok: true, modules: empty.modules, terms: [] })
})
