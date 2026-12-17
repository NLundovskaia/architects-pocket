import test from 'node:test'
import assert from 'node:assert/strict'
import { createAppStore } from '../src/state/app-state.js'
import { bindAppEvents, restoreRoute } from '../src/ui/events.js'
import { renderApp } from '../src/ui/render.js'

const moduleId = 'user-module:one / & ?'
const modules = [{ id: moduleId, title: 'Module <one>', sourceDocument: 'user-created' }, { id: 'empty', title: 'Empty', sourceDocument: 'user-created' }]
const terms = [
  { id: 'a', moduleId, term: 'First', definition: 'First definition', topicIds: [], source: { document: 'user-created' } },
  { id: 'b', moduleId, term: 'Second', definition: 'Second definition', topicIds: [], source: { document: 'user-created' } },
]

function makeStore(options = {}) {
  return createAppStore({ terms, modules, personalGlossaryWritable: true, persistPersonalGlossary: () => ({ ok: true }), ...options })
}

function environment() {
  const saved = new Map(['location', 'history', 'addEventListener', 'FormData', 'confirm'].map((key) => [key, globalThis[key]]))
  const listeners = new Map()
  let url = new URL('http://localhost/sub/#home')
  const entries = [url.href]
  let index = 0
  globalThis.location = { get href() { return url.href }, get hash() { return url.hash } }
  globalThis.history = {
    pushState(_state, _title, next) { url = new URL(next); entries.splice(index + 1); entries.push(url.href); index += 1 },
    replaceState(_state, _title, next) { url = new URL(next); entries[index] = url.href },
  }
  globalThis.addEventListener = (name, fn) => listeners.set(name, fn)
  globalThis.FormData = class { constructor(form) { this.values = form.values } get(name) { return this.values[name] ?? null } }
  const handlers = new Map()
  const root = {
    addEventListener(name, fn) { handlers.set(name, fn) },
    contains() { return true },
    click(action, extras = {}) { const target = { dataset: { action, ...extras } }; handlers.get('click')({ target: { closest: () => target }, preventDefault() {} }) },
    input(draft, name, value) { handlers.get('input')({ target: { name, value, matches(selector) { return selector === `[data-draft="${draft}"]` } } }) },
    submit(action, values) { handlers.get('submit')({ target: { dataset: { action }, values }, preventDefault() {} }) },
  }
  return {
    root,
    move(delta) { index += delta; url = new URL(entries[index]); listeners.get('popstate')() },
    setHash(hash) { url.hash = hash },
    restore() { for (const [key, value] of saved) { if (value === undefined) delete globalThis[key]; else globalThis[key] = value } },
  }
}

test('module authoring navigates home on success and drafts survive Back and Forward', () => {
  const env = environment()
  try {
    const store = makeStore()
    bindAppEvents(env.root, store)
    env.root.click('new-module')
    env.root.input('module', 'title', '  New module  ')
    env.move(-1)
    assert.equal(store.getState().view, 'home')
    env.move(1)
    assert.equal(store.getState().moduleDraft, '  New module  ')
    env.root.submit('create-module-form', { title: store.getState().moduleDraft })
    assert.equal(store.getState().view, 'home')
    assert.equal(store.getState().moduleDraft, '')
    assert.equal(store.getModules().at(-1).title, 'New module')
    assert.equal(globalThis.location.hash, '#home')
  } finally { env.restore() }
})

test('concept route safely encodes its module, restores search on cancel, and creates the visible resume card', () => {
  const env = environment()
  const sessions = []
  try {
    const store = makeStore({ persistSession: (session) => { sessions.push(session); return { ok: true } } })
    bindAppEvents(env.root, store)
    env.root.click('start-module', { moduleId })
    store.navigate(1)
    store.setQuery('First')
    env.root.click('new-concept')
    assert.equal(new URLSearchParams(globalThis.location.hash.split('?')[1]).get('module'), moduleId)
    assert.equal(store.getState().view, 'new-concept')
    env.root.input('concept', 'term', 'My idea')
    env.root.input('concept', 'definition', 'My definition')
    env.move(-1)
    assert.equal(store.getState().searchQuery, 'First')
    env.move(1)
    assert.equal(store.getState().conceptDrafts[moduleId].term, 'My idea')
    env.root.click('cancel-concept')
    assert.equal(store.getState().selectedModuleId, moduleId)
    assert.equal(store.getState().searchQuery, 'First')
    store.setQuery('')
    assert.equal(store.getCurrentTerm().id, 'b')
    env.root.click('new-concept')
    env.root.submit('create-concept-form', { term: 'My idea', definition: 'My definition', moduleId: 'empty' })
    assert.equal(store.getState().view, 'study')
    assert.equal(store.getCurrentTerm().term, 'My idea')
    assert.equal(store.getCurrentTerm().moduleId, moduleId)
    assert.equal(sessions.at(-1).termId, store.getCurrentTerm().id)
    assert.equal(store.getModuleProgress(moduleId).total, 3)
    assert.equal(store.getState().conceptDrafts[moduleId], undefined)
    store.showHome()
    store.continueStudy()
    assert.equal(store.getCurrentTerm().term, 'My idea')
  } finally { env.restore() }
})

test('confirmation cancellation and failed confirmed writes keep the form and draft; acceptance navigates on success', () => {
  const env = environment()
  let writable = false
  try {
    const store = makeStore({ persistPersonalGlossary: () => writable ? { ok: true } : { ok: false } })
    bindAppEvents(env.root, store)
    env.root.click('start-module', { moduleId })
    env.root.click('new-concept')
    env.root.input('concept', 'term', 'First')
    env.root.input('concept', 'definition', 'Different definition')
    const values = { term: 'First', definition: 'Different definition' }
    globalThis.confirm = () => false
    env.root.submit('create-concept-form', values)
    assert.equal(store.getState().view, 'new-concept')
    assert.equal(store.getState().conceptDrafts[moduleId].definition, values.definition)
    globalThis.confirm = () => true
    env.root.submit('create-concept-form', values)
    assert.equal(store.getState().view, 'new-concept')
    assert.equal(store.getProgress().total, 2)
    assert.equal(store.getState().personalNoticeError, true)
    writable = true
    env.root.submit('create-concept-form', values)
    assert.equal(store.getState().view, 'study')
    assert.equal(store.getCurrentTerm().definition, values.definition)
    assert.equal(store.getProgress().total, 3)
  } finally { env.restore() }
})

test('route restoration validates module ids, supports empty modules, and does not change resume on form entry', () => {
  const env = environment()
  let writes = 0
  try {
    const store = makeStore({ initialSession: { moduleId, termId: 'b' }, persistSession: () => { writes++; return { ok: true } } })
    env.setHash('#new-concept?module=empty')
    restoreRoute(store)
    assert.equal(store.getState().view, 'new-concept')
    assert.equal(store.getSelectedModule().id, 'empty')
    assert.equal(writes, 0)
    assert.equal(store.getState().sessionPosition.termId, 'b')
    env.setHash('#new-concept?module=missing')
    restoreRoute(store)
    assert.equal(store.getState().view, 'home')
    env.setHash('#study?module=empty')
    restoreRoute(store)
    assert.equal(store.getState().view, 'study')
    assert.equal(store.getCurrentTerm(), null)
  } finally { env.restore() }
})

test('home and dedicated forms render escaped values and move focus without replacing a form on draft updates', () => {
  const previous = globalThis.document
  let focused = 0
  const heading = { focus() { focused++ } }
  const notice = { textContent: '', hidden: false, classList: { toggle() {} } }
  const container = { innerHTML: '', querySelector(selector) { return selector === '[data-view-heading]' ? heading : null } }
  const root = { dataset: {}, innerHTML: '', contains() { return true }, querySelector(selector) { if (selector === '[data-view-container]') return container; if (selector === '[data-personal-notice]') return notice; return null } }
  globalThis.document = { activeElement: {}, body: {} }
  try {
    const store = makeStore()
    renderApp(root, store)
    assert.match(container.innerHTML, /data-action="new-module"/)
    assert.doesNotMatch(container.innerHTML, /personal-library|create-module-form|create-concept-form/)
    store.showNewConcept(moduleId)
    store.setConceptDraft(moduleId, 'term', 'A "quoted" term')
    renderApp(root, store)
    assert.match(container.innerHTML, /Module &lt;one&gt;/)
    assert.match(container.innerHTML, /A &quot;quoted&quot; term/)
    assert.doesNotMatch(container.innerHTML, /<select/)
    const count = focused
    container.innerHTML = 'existing form and focus'
    store.setConceptDraft(moduleId, 'definition', 'typed')
    renderApp(root, store)
    assert.equal(container.innerHTML, 'existing form and focus')
    assert.equal(focused, count)
    store.showNewModule()
    renderApp(root, store)
    assert.match(container.innerHTML, /data-action="create-module-form"/)
    assert.equal(focused, count + 1)
  } finally { if (previous === undefined) delete globalThis.document; else globalThis.document = previous }
})

test('Study exposes New concept only for a selected module, including an empty one', () => {
  const previous = globalThis.document
  const makeElement = () => ({ dataset: {}, style: {}, classList: { toggle() {} }, setAttribute() {}, querySelectorAll() { return [] }, querySelector() { return makeElement() }, append() {} })
  const elements = new Map()
  const getElement = (selector) => {
    if (!elements.has(selector)) elements.set(selector, makeElement())
    return elements.get(selector)
  }
  const root = { dataset: {}, innerHTML: '', contains() { return false }, querySelector: getElement, querySelectorAll() { return [] } }
  globalThis.document = { activeElement: null, body: {}, createElement: makeElement }
  try {
    const store = makeStore()
    store.startAll()
    renderApp(root, store)
    assert.equal(getElement('[data-action="new-concept"]').hidden, true)
    store.setModule(moduleId)
    renderApp(root, store)
    assert.equal(getElement('[data-action="new-concept"]').hidden, false)
    store.setModule('empty')
    renderApp(root, store)
    assert.equal(getElement('[data-action="new-concept"]').hidden, false)
    assert.equal(store.getCurrentTerm(), null)
  } finally { if (previous === undefined) delete globalThis.document; else globalThis.document = previous }
})

test('read-only authoring shows a disabled form and an explanatory notice', () => {
  const previous = globalThis.document
  const notice = { textContent: '', classList: { toggle() {} } }
  const container = { innerHTML: '', querySelector() { return null } }
  const root = { dataset: {}, innerHTML: '', contains() { return false }, querySelector(selector) { return selector === '[data-view-container]' ? container : selector === '[data-personal-notice]' ? notice : null } }
  globalThis.document = { activeElement: null, body: {} }
  try {
    const store = makeStore({ personalGlossaryWritable: false })
    store.showNewModule()
    renderApp(root, store)
    assert.match(container.innerHTML, /required disabled/)
    assert.match(notice.textContent, /read-only/)
    store.showNewConcept('empty')
    renderApp(root, store)
    assert.match(container.innerHTML, /required disabled/)
    assert.match(notice.textContent, /read-only/)
  } finally { if (previous === undefined) delete globalThis.document; else globalThis.document = previous }
})
