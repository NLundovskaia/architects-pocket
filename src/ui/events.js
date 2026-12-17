export function bindAppEvents(root, store) {
  let keyboardActivationPending = false

  root.addEventListener('click', (event) => {
    const actionTarget = event.target.closest('[data-action]')
    if (!actionTarget || !root.contains(actionTarget)) return
    const { action } = actionTarget.dataset

    if (action === 'flip') {
      if (event.detail === 0 && keyboardActivationPending) {
        keyboardActivationPending = false
        return
      }
      store.toggleCard()
      return
    }

    if (action === 'home') {
      event.preventDefault()
      if (store.getState().view !== 'home') {
        store.showHome()
        navigateHistory('home')
      }
      return
    }
    if (action === 'continue') {
      if (store.continueStudy().ok) navigateHistory('study', store.getState().selectedModuleId)
      return
    }
    if (action === 'start-all') {
      if (store.startAll().ok) navigateHistory('study', 'all')
      return
    }
    if (action === 'start-module') {
      if (store.startModule(actionTarget.dataset.moduleId).ok) navigateHistory('study', actionTarget.dataset.moduleId)
      return
    }
    if (action === 'new-module') {
      if (store.showNewModule().ok) navigateHistory('new-module')
      return
    }
    if (action === 'new-concept') {
      const moduleId = store.getState().selectedModuleId
      if (store.showNewConcept(moduleId).ok) navigateHistory('new-concept', moduleId)
      return
    }
    if (action === 'cancel-concept') {
      const moduleId = store.getState().selectedModuleId
      if (store.returnToModule(moduleId).ok) navigateHistory('study', moduleId)
      return
    }
    if (action === 'clear-search') {
      const search = root.querySelector('input[data-action="search"]')
      if (search) {
        search.value = ''
        search.focus()
      }
      store.setQuery('')
      return
    }
    if (action === 'retry') {
      return
    }
    if (action === 'previous') store.navigate(-1)
    if (action === 'next') store.navigate(1)
    if (action === 'status') {
      const current = store.getCurrentTerm()
      if (current) store.setLearningStatus(current.id, actionTarget.dataset.status)
    }
  })

  root.addEventListener('input', (event) => {
    if (event.target.matches('input[data-action="search"]')) store.setQuery(event.target.value)
    if (event.target.matches('[data-draft="module"]')) store.setModuleDraft(event.target.value)
    if (event.target.matches('[data-draft="concept"]')) store.setConceptDraft(store.getState().selectedModuleId, event.target.name, event.target.value)
  })

  root.addEventListener('change', (event) => {
    if (event.target.matches('select[data-action="module"]') && store.setModule(event.target.value).ok) navigateHistory('study', event.target.value, true)
  })

  root.addEventListener('submit', (event) => {
    const form = event.target
    if (!root.contains(form)) return
    if (form.dataset.action === 'create-module-form') {
      event.preventDefault()
      const result = store.createPersonalModule(new FormData(form).get('title'))
      if (result.ok) {
        store.clearAuthoringDraft('new-module')
        store.showHome()
        navigateHistory('home')
      }
      return
    }
    if (form.dataset.action === 'create-concept-form') {
      event.preventDefault()
      const values = new FormData(form)
      const concept = {
        moduleId: store.getState().selectedModuleId,
        term: values.get('term'),
        definition: values.get('definition'),
      }
      let result = store.createPersonalConcept(concept)
      if (result.error === 'confirmation-required') {
        const accepted = typeof globalThis.confirm === 'function' && globalThis.confirm(`${result.message}\n\nKeep both concepts?`)
        if (accepted) result = store.createPersonalConcept({ ...concept, confirmDifferentDefinition: true })
        else store.reportPersonalNotice('No concept was added. The existing course entry remains unchanged.', false)
      }
      if (result.ok) {
        store.clearAuthoringDraft('new-concept', concept.moduleId)
        store.showCreatedConcept(concept.moduleId, result.concept.id)
        navigateHistory('study', concept.moduleId)
      }
    }
  })

  root.addEventListener('keydown', (event) => {
    const card = event.target.closest('[data-action="flip"]')
    if (!card || !root.contains(card)) return
    if (event.key === 'Enter' && !event.repeat) {
      event.preventDefault()
      keyboardActivationPending = true
      store.toggleCard()
      return
    }
    if (event.key === ' ') event.preventDefault()
  })

  root.addEventListener('keyup', (event) => {
    const card = event.target.closest('[data-action="flip"]')
    if (!card || !root.contains(card)) return
    if (event.key === 'Enter') {
      globalThis.setTimeout(() => { keyboardActivationPending = false }, 0)
      return
    }
    if (event.key !== ' ') return
    event.preventDefault()
    keyboardActivationPending = true
    store.toggleCard()
    globalThis.setTimeout(() => { keyboardActivationPending = false }, 0)
  })

  if (typeof globalThis.addEventListener === 'function') {
    globalThis.addEventListener('popstate', () => restoreRoute(store))
  }
}

export function restoreRoute(store) {
  const hash = globalThis.location.hash.slice(1)
  const [view, query = ''] = hash.split('?')
  const moduleId = new URLSearchParams(query).get('module')
  if (view === 'new-module') return store.showNewModule()
  if (view === 'new-concept' && moduleId && store.showNewConcept(moduleId).ok) return { ok: true }
  if (view === 'study') {
    if (!moduleId) return store.showStudy().ok ? { ok: true } : store.showHome()
    if (moduleId === 'all') {
      if (store.getState().view === 'study' && store.getState().selectedModuleId === 'all') return { ok: true }
      return store.returnToAll()
    }
    if (store.returnToModule(moduleId).ok) return { ok: true }
  }
  return store.showHome()
}

function navigateHistory(view, moduleId = null, replace = false) {
  const url = new URL(globalThis.location.href)
  const query = moduleId === null ? '' : `?${new URLSearchParams({ module: moduleId })}`
  url.hash = `${view}${query}`
  globalThis.history[replace ? 'replaceState' : 'pushState']({ view, moduleId }, '', url)
}
