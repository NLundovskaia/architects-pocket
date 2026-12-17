import test from 'node:test'
import assert from 'node:assert/strict'
import { createAppStore } from '../src/state/app-state.js'
import { renderApp } from '../src/ui/render.js'

const modules = [
  { id: 'm1', title: 'First module', sourceDocument: 'first.pdf' },
  { id: 'm2', title: 'Second module', sourceDocument: 'second.pdf' },
]
const terms = [
  { id: 'm1:a', moduleId: 'm1', term: 'A', definition: 'First definition', topicIds: [], source: { document: 'first.pdf', page: 1 } },
  { id: 'm2:b', moduleId: 'm2', term: 'B', definition: 'Second definition', topicIds: [], source: { document: 'second.pdf', page: 1 } },
]

test('dashboard renders each full module card as one button with accessible progress information', () => {
  const previousDocument = globalThis.document
  const container = { innerHTML: '', querySelector() { return null } }
  const root = {
    dataset: {},
    innerHTML: '',
    contains() { return false },
    querySelector(selector) { return selector === '[data-view-container]' ? container : null },
  }
  globalThis.document = { activeElement: null, body: {} }
  try {
    const store = createAppStore({ terms, modules, initialStatuses: { 'm1:a': 'mastered' } })
    renderApp(root, store)
    const html = container.innerHTML
    assert.equal((html.match(/<button class="module-card"/g) ?? []).length, 2)
    assert.match(html, /Study module 1: First module\. 1 concepts, 1 mastered, 100% complete\./)
    assert.match(html, /Study module 2: Second module\. 1 concepts, 0 mastered, 0% complete\./)
    assert.doesNotMatch(html, /class="module-open"/)
    assert.match(html, /class="module-chevron"/)
  } finally {
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
  }
})
