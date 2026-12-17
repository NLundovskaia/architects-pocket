import test from 'node:test'
import assert from 'node:assert/strict'
import { bindAppEvents } from '../src/ui/events.js'

function createEventRoot() {
  const handlers = new Map()
  const card = { dataset: { action: 'flip' } }
  return {
    card,
    addEventListener(type, handler) { handlers.set(type, handler) },
    contains(target) { return target === card },
    dispatch(type, event) { handlers.get(type)(event) },
  }
}

function cardTarget(card) {
  return { closest: (selector) => ['[data-action="flip"]', '[data-action]'].includes(selector) ? card : null }
}

test('clicking the card delegates a flip action to the State Manager', () => {
  const root = createEventRoot()
  let toggles = 0
  bindAppEvents(root, { toggleCard: () => { toggles += 1 } })
  root.dispatch('click', { target: cardTarget(root.card) })
  assert.equal(toggles, 1)
})

test('changing the module selector delegates the selected module ID', () => {
  const root = createEventRoot()
  let selectedModule = null
  bindAppEvents(root, { setModule: (moduleId) => { selectedModule = moduleId; return { ok: false } } })
  root.dispatch('change', {
    target: {
      value: 'module-02',
      matches: (selector) => selector === 'select[data-action="module"]',
    },
  })
  assert.equal(selectedModule, 'module-02')
})

test('personal module form retains input after failure and navigates after successful creation', () => {
  const root = createEventRoot()
  const form = { dataset: { action: 'create-module-form' }, resets: 0, reset() { this.resets += 1 } }
  root.contains = (target) => target === form
  const previousFormData = globalThis.FormData
  globalThis.FormData = class { constructor() {} get(name) { return name === 'title' ? 'My module' : null } }
  const oldLocation = globalThis.location
  const oldHistory = globalThis.history
  globalThis.location = { href: 'http://localhost/#new-module' }
  globalThis.history = { pushState() {} }
  let attempts = 0
  let cleared = false
  let wentHome = false
  try {
    bindAppEvents(root, { createPersonalModule: () => (++attempts === 1 ? { ok: false } : { ok: true }), clearAuthoringDraft: () => { cleared = true }, showHome: () => { wentHome = true } })
    let prevented = false
    root.dispatch('submit', { target: form, preventDefault() { prevented = true } })
    assert.equal(prevented, true)
    assert.equal(form.resets, 0)
    root.dispatch('submit', { target: form, preventDefault() {} })
    assert.equal(form.resets, 0)
    assert.equal(cleared, true)
    assert.equal(wentHome, true)
  } finally {
    if (previousFormData === undefined) delete globalThis.FormData
    else globalThis.FormData = previousFormData
    if (oldLocation === undefined) delete globalThis.location
    else globalThis.location = oldLocation
    if (oldHistory === undefined) delete globalThis.history
    else globalThis.history = oldHistory
  }
})

test('clicking nested content inside a module card delegates module navigation', () => {
  const root = createEventRoot()
  const card = { dataset: { action: 'start-module', moduleId: 'module-02' } }
  root.contains = (target) => target === card
  let selectedModule = null
  const oldLocation = globalThis.location
  const oldHistory = globalThis.history
  globalThis.location = { href: 'http://localhost/app/#home' }
  globalThis.history = { pushState() {} }
  try {
    bindAppEvents(root, { startModule: (id) => { selectedModule = id; return { ok: true } } })
    root.dispatch('click', { target: { closest: (selector) => selector === '[data-action]' ? card : null } })
    assert.equal(selectedModule, 'module-02')
  } finally {
    if (oldLocation === undefined) delete globalThis.location
    else globalThis.location = oldLocation
    if (oldHistory === undefined) delete globalThis.history
    else globalThis.history = oldHistory
  }
})

test('clear-search action clears the field, focuses it, and dispatches an empty query', () => {
  const root = createEventRoot()
  const clear = { dataset: { action: 'clear-search' } }
  const search = { value: 'architecture', focused: false, focus() { this.focused = true } }
  root.contains = (target) => target === clear
  root.querySelector = () => search
  let query = null
  bindAppEvents(root, { setQuery: (value) => { query = value } })
  root.dispatch('click', { target: { closest: () => clear } })
  assert.equal(search.value, '')
  assert.equal(search.focused, true)
  assert.equal(query, '')
})

test('Enter and Space keyboard activation flip exactly once and prevent page scrolling', async () => {
  const root = createEventRoot()
  let toggles = 0
  bindAppEvents(root, { toggleCard: () => { toggles += 1 } })

  let enterPrevented = false
  root.dispatch('keydown', { target: cardTarget(root.card), key: 'Enter', repeat: false, preventDefault() { enterPrevented = true } })
  root.dispatch('keyup', { target: cardTarget(root.card), key: 'Enter' })
  root.dispatch('click', { target: cardTarget(root.card), detail: 0 })
  assert.equal(enterPrevented, true)
  assert.equal(toggles, 1)

  let spaceDownPrevented = false
  let spaceUpPrevented = false
  root.dispatch('keydown', { target: cardTarget(root.card), key: ' ', preventDefault() { spaceDownPrevented = true } })
  root.dispatch('keyup', { target: cardTarget(root.card), key: ' ', preventDefault() { spaceUpPrevented = true } })
  root.dispatch('click', { target: cardTarget(root.card), detail: 0 })
  assert.equal(spaceDownPrevented, true)
  assert.equal(spaceUpPrevented, true)
  assert.equal(toggles, 2)
})
