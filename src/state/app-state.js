import { calculateProgress } from '../features/progress.js'
import { MAX_DEFINITION_LENGTH, MAX_MODULE_NAME_LENGTH, MAX_TERM_LENGTH, generatePersonalId, normalizePersonalDefinition, normalizePersonalTerm } from '../services/personal-glossary.js'

const learningStatuses = new Set(['mastered', 'study-again'])

/**
 * Create the application store. UI events call actions; subscribers render from snapshots.
 * Persistence adapters are injected so state logic does not access browser storage directly.
 * @param {{ terms: import('../types/glossary.js').GlossaryTerm[], modules?: import('../types/glossary.js').GlossaryModule[], initialStatuses?: Record<string, 'mastered'|'study-again'>, initialStorageNotice?: string|null, initialSession?: {moduleId:string,termId:string}|null, persistStatuses?: (statuses: Record<string, string>) => { ok: boolean, error?: string }, persistSession?: (session:{moduleId:string,termId:string}) => {ok:boolean,error?:string} }} options
 */
export function createAppStore({ terms, modules = [], initialStatuses = {}, initialStorageNotice = null, initialSession = null, initialPersonalNotice = null, initialPersonalGlossary = { schemaVersion: 1, modules: [], terms: [] }, personalGlossaryWritable = false, persistPersonalGlossary = () => ({ ok: false, error: 'personal-glossary-read-only' }), persistStatuses = () => ({ ok: true }), persistSession = () => ({ ok: true }) }) {
  let cards = terms.map(cloneAndFreeze)
  const providedModules = modules.length > 0
    ? modules
    : [...new Set(cards.map((card) => card.moduleId))].map((id) => ({ id, title: id, sourceDocument: '' }))
  let moduleList = providedModules.map(cloneAndFreeze)
  let cardsById = new Map(cards.map((card) => [card.id, card]))
  let modulesById = new Map(moduleList.map((module) => [module.id, module]))
  let personalGlossary = cloneAndFreeze(initialPersonalGlossary)
  let personalWritable = personalGlossaryWritable
  const listeners = new Set()
  const statuses = Object.fromEntries(
    Object.entries(initialStatuses).filter(([id, status]) => cardsById.has(id) && learningStatuses.has(status)),
  )
  const validSession = isValidSession(initialSession, cardsById, modulesById) ? initialSession : null

  let state = freezeSnapshot({
    view: 'home',
    selectedModuleId: 'all',
    currentTermId: validSession?.termId ?? cards[0]?.id ?? null,
    cardFlipped: false,
    searchQuery: '',
    preSearchTermId: null,
    topicFilter: 'all',
    statusFilter: 'all',
    statuses,
    sessionPosition: validSession,
    persistence: { ok: true, error: null },
    sessionPersistence: { ok: true, error: null },
    storageNotice: initialStorageNotice,
    personalNotice: initialPersonalNotice,
    personalNoticeError: Boolean(initialPersonalNotice),
    homeRevision: 0,
    moduleDraft: '',
    conceptDrafts: {},
  })

  function publish(nextState) {
    state = freezeSnapshot(nextState)
    for (const listener of [...listeners]) listener(state)
  }

  function visibleTermsFor(filters = state) {
    return filterTerms(cards, filters)
  }

  function saveSession(nextState) {
    const term = cardsById.get(nextState.currentTermId)
    if (!term) return { ok: true }
    const session = { moduleId: term.moduleId, termId: term.id }
    let result
    try {
      result = persistSession(session) ?? { ok: false, error: 'session-write-failed' }
    } catch {
      result = { ok: false, error: 'session-write-failed' }
    }
    nextState.sessionPosition = session
    nextState.sessionPersistence = { ok: result.ok, error: result.error ?? null }
    return result
  }

  function hasResumePosition() {
    return isValidSession(state.sessionPosition, cardsById, modulesById)
  }

  function updateFilters(changes, { persistPosition = false, restorePreSearch = false } = {}) {
    const next = { ...state, ...changes }
    let visible = visibleTermsFor(next)
    let preferredId = null

    if (restorePreSearch) {
      const remembered = cardsById.get(state.preSearchTermId)
      const compatibleWithModule = remembered && (next.selectedModuleId === 'all' || remembered.moduleId === next.selectedModuleId)
      if (compatibleWithModule && visible.some((term) => term.id === remembered.id)) preferredId = remembered.id
      next.preSearchTermId = null
    }

    const selectionChangedByFilter = !visible.some((term) => term.id === next.currentTermId)
    if (preferredId) next.currentTermId = preferredId
    else if (selectionChangedByFilter) next.currentTermId = visible[0]?.id ?? null

    if (next.currentTermId !== state.currentTermId) next.cardFlipped = false
    if (persistPosition && next.view === 'study' && !next.searchQuery.trim() && (selectionChangedByFilter || changes.selectedModuleId || restorePreSearch)) saveSession(next)
    publish(next)
    return { ok: true }
  }

  function enterStudy(moduleId, resume = false) {
    if (moduleId !== 'all' && !modulesById.has(moduleId)) return { ok: false, error: 'unknown-module' }
    const next = {
      ...state,
      view: 'study',
      selectedModuleId: moduleId,
      searchQuery: '',
      preSearchTermId: null,
      topicFilter: 'all',
      statusFilter: 'all',
      cardFlipped: false,
    }
    const savedSession = isValidSession(state.sessionPosition, cardsById, modulesById) ? state.sessionPosition : null
    const resumeTerm = resume && savedSession ? cardsById.get(savedSession.termId) : null
    const compatibleResume = resumeTerm && (moduleId === 'all' || resumeTerm.moduleId === moduleId)
    next.currentTermId = compatibleResume ? resumeTerm.id : cards.find((term) => moduleId === 'all' || term.moduleId === moduleId)?.id ?? null
    if (!resume || !compatibleResume) saveSession(next)
    publish(next)
    return { ok: true }
  }

  return Object.freeze({
    getState: () => state,
    getModules: () => moduleList,
    isPersonalGlossaryWritable: () => personalWritable,
    getVisibleTerms: () => visibleTermsFor(state),
    getCurrentTerm: () => cardsById.get(state.currentTermId) ?? null,
    getResumeTerm: () => cardsById.get(state.sessionPosition?.termId) ?? null,
    getProgress: () => calculateProgress(cards, state.statuses),
    getModuleProgress: (moduleId) => calculateProgress(cards.filter((card) => card.moduleId === moduleId), state.statuses),
    getSelectedModuleProgress: () => state.selectedModuleId === 'all'
      ? null
      : calculateProgress(cards.filter((card) => card.moduleId === state.selectedModuleId), state.statuses),
    getSelectedModule: () => modulesById.get(state.selectedModuleId) ?? null,
    hasResumePosition,
    subscribe(listener) {
      if (typeof listener !== 'function') throw new TypeError('Subscriber must be a function')
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    startModule(moduleId) { return enterStudy(moduleId, false) },
    startAll() { return enterStudy('all', false) },
    showNewModule() {
      publish({ ...state, view: 'new-module', personalNotice: null, personalNoticeError: false })
      return { ok: true }
    },
    showNewConcept(moduleId) {
      if (!modulesById.has(moduleId)) return { ok: false, error: 'unknown-module' }
      const changedModule = state.selectedModuleId !== moduleId
      const resumeTerm = state.sessionPosition?.moduleId === moduleId ? cardsById.get(state.sessionPosition.termId) : null
      publish({ ...state, ...(changedModule ? { selectedModuleId: moduleId, currentTermId: resumeTerm?.id ?? cards.find((term) => term.moduleId === moduleId)?.id ?? null, searchQuery: '', preSearchTermId: null, topicFilter: 'all', statusFilter: 'all', cardFlipped: false } : {}), view: 'new-concept', personalNotice: null, personalNoticeError: false })
      return { ok: true }
    },
    returnToModule(moduleId) {
      if (!modulesById.has(moduleId)) return { ok: false, error: 'unknown-module' }
      if (state.selectedModuleId !== moduleId || state.view === 'home') return enterStudy(moduleId, true)
      publish({ ...state, view: 'study', personalNotice: null, personalNoticeError: false })
      return { ok: true }
    },
    returnToAll() {
      if (state.selectedModuleId !== 'all') return enterStudy('all', true)
      const resumeTerm = state.view === 'home' ? cardsById.get(state.sessionPosition?.termId) : null
      publish({ ...state, view: 'study', currentTermId: resumeTerm?.id ?? state.currentTermId, cardFlipped: false })
      return { ok: true }
    },
    showCreatedConcept(moduleId, termId) {
      if (!modulesById.has(moduleId) || cardsById.get(termId)?.moduleId !== moduleId) return { ok: false, error: 'unknown-term' }
      const next = { ...state, view: 'study', selectedModuleId: moduleId, currentTermId: termId, searchQuery: '', preSearchTermId: null, topicFilter: 'all', statusFilter: 'all', cardFlipped: false }
      saveSession(next)
      publish(next)
      return { ok: true }
    },
    setModuleDraft(value) { publish({ ...state, moduleDraft: String(value ?? '') }) },
    setConceptDraft(moduleId, field, value) {
      if (!modulesById.has(moduleId) || !['term', 'definition'].includes(field)) return
      const draft = { ...(state.conceptDrafts[moduleId] ?? { term: '', definition: '' }), [field]: String(value ?? '') }
      publish({ ...state, conceptDrafts: { ...state.conceptDrafts, [moduleId]: draft } })
    },
    clearAuthoringDraft(view, moduleId) {
      if (view === 'new-module') publish({ ...state, moduleDraft: '' })
      else if (view === 'new-concept') {
        const drafts = { ...state.conceptDrafts }
        delete drafts[moduleId]
        publish({ ...state, conceptDrafts: drafts })
      }
    },
    continueStudy() {
      if (!hasResumePosition()) return { ok: false, error: 'no-resume-position' }
      return enterStudy(state.sessionPosition.moduleId, true)
    },
    createPersonalModule(titleValue) {
      if (!personalWritable) return personalActionError('Personal glossary storage is read-only. Existing saved data was not changed.')
      const title = String(titleValue ?? '').trim().replace(/\s+/g, ' ')
      if (!title) return personalActionError('Enter a module name.')
      if (title.length > MAX_MODULE_NAME_LENGTH) return personalActionError(`Module names may be at most ${MAX_MODULE_NAME_LENGTH} characters.`)
      const normalizedTitle = title.toLocaleLowerCase()
      if (moduleList.some((module) => module.title.trim().replace(/\s+/g, ' ').toLocaleLowerCase() === normalizedTitle)) {
        return personalActionError('A module with that name already exists.')
      }
      const generated = generatePersonalId('module', [...modulesById.keys(), ...cardsById.keys()])
      if (!generated.ok) return personalActionError('A secure unique ID could not be generated. No data was saved.')
      const module = { id: generated.id, title, sourceDocument: 'user-created' }
      const nextDataset = { ...personalGlossary, modules: [...personalGlossary.modules, module] }
      let saved
      try { saved = persistPersonalGlossary(nextDataset) } catch { saved = { ok: false, error: 'storage-write-failed' } }
      if (!saved?.ok) return personalActionError(saved?.error === 'storage-conflict' ? 'Personal glossary changed in another tab. The module was not saved; your entry is still available in the form.' : 'The module could not be saved. Your entry is still available in the form.')
      personalGlossary = cloneAndFreeze(nextDataset)
      rebuildCollections([...moduleList, module], cards)
      publish({ ...state, personalNotice: `“${title}” was saved.`, personalNoticeError: false, homeRevision: state.homeRevision + 1 })
      return { ok: true, module: modulesById.get(module.id) }
    },
    createPersonalConcept({ moduleId, term: termValue, definition: definitionValue, confirmDifferentDefinition = false } = {}) {
      if (!personalWritable) return personalActionError('Personal glossary storage is read-only. Existing saved data was not changed.')
      const term = String(termValue ?? '').trim().replace(/\s+/g, ' ')
      const definition = String(definitionValue ?? '').trim()
      if (!modulesById.has(moduleId)) return personalActionError('Choose a valid module.')
      if (!term || !definition) return personalActionError('A concept name and definition are required.')
      if (term.length > MAX_TERM_LENGTH) return personalActionError(`Concept names may be at most ${MAX_TERM_LENGTH} characters.`)
      if (definition.length > MAX_DEFINITION_LENGTH) return personalActionError(`Definitions may be at most ${MAX_DEFINITION_LENGTH} characters.`)
      const sameName = cards.filter((card) => card.moduleId === moduleId && normalizePersonalTerm(card.term) === normalizePersonalTerm(term))
      if (sameName.some((card) => normalizePersonalDefinition(card.definition) === normalizePersonalDefinition(definition))) {
        return personalActionError('This concept and definition already exist in the selected module.')
      }
      if (sameName.length && !confirmDifferentDefinition) {
        return { ok: false, error: 'confirmation-required', message: 'A concept with this name exists in the selected module with a different definition. Confirm to keep both source-specific concepts.' }
      }
      const generated = generatePersonalId('concept', [...modulesById.keys(), ...cardsById.keys()])
      if (!generated.ok) return personalActionError('A secure unique ID could not be generated. No data was saved.')
      const concept = {
        id: generated.id,
        moduleId,
        term,
        definition,
        topicIds: [],
        source: { document: 'user-created', section: 'Personal glossary' },
      }
      const nextDataset = { ...personalGlossary, terms: [...personalGlossary.terms, concept] }
      let saved
      try { saved = persistPersonalGlossary(nextDataset) } catch { saved = { ok: false, error: 'storage-write-failed' } }
      if (!saved?.ok) return personalActionError(saved?.error === 'storage-conflict' ? 'Personal glossary changed in another tab. The concept was not saved; your entry is still available in the form.' : 'The concept could not be saved. Your entry is still available in the form.')
      personalGlossary = cloneAndFreeze(nextDataset)
      rebuildCollections(moduleList, [...cards, concept])
      publish({ ...state, personalNotice: `“${term}” was saved to ${modulesById.get(moduleId)?.title ?? 'the module'}.`, personalNoticeError: false, homeRevision: state.homeRevision + 1 })
      return { ok: true, concept: cardsById.get(concept.id) }
    },
    reportPersonalNotice(message, isError = true) {
      publish({ ...state, personalNotice: String(message), personalNoticeError: Boolean(isError) })
      return { ok: true }
    },
    showHome() {
      const next = { ...state, view: 'home', cardFlipped: false, searchQuery: '', preSearchTermId: null }
      if (state.view === 'study' && !state.searchQuery.trim()) saveSession(next)
      publish(next)
      return { ok: true }
    },
    showStudy() {
      const resumeTerm = isValidSession(state.sessionPosition, cardsById, modulesById) ? cardsById.get(state.sessionPosition.termId) : null
      const next = {
        ...state,
        view: 'study',
        selectedModuleId: resumeTerm ? state.sessionPosition.moduleId : state.selectedModuleId,
        currentTermId: resumeTerm?.id ?? state.currentTermId,
        searchQuery: '',
        preSearchTermId: null,
        cardFlipped: false,
      }
      if (!cardsById.has(next.currentTermId)) return { ok: false, error: 'no-current-term' }
      publish(next)
      return { ok: true }
    },
    setModule(moduleId) {
      if (moduleId !== 'all' && !modulesById.has(moduleId)) return { ok: false, error: 'unknown-module' }
      return updateFilters({ selectedModuleId: moduleId }, { persistPosition: true })
    },
    setQuery(searchQuery) {
      const query = String(searchQuery ?? '')
      const wasSearching = state.searchQuery.trim().length > 0
      const isSearching = query.trim().length > 0
      const changes = { searchQuery: query }
      if (!wasSearching && isSearching) changes.preSearchTermId = state.currentTermId
      return updateFilters(changes, {
        restorePreSearch: wasSearching && !isSearching,
        persistPosition: wasSearching && !isSearching,
      })
    },
    setTopic(topicFilter) { return updateFilters({ topicFilter: String(topicFilter ?? 'all') }) },
    setStatusFilter(statusFilter) {
      if (!['all', 'unreviewed', ...learningStatuses].includes(statusFilter)) return { ok: false, error: 'unknown-status-filter' }
      return updateFilters({ statusFilter: String(statusFilter) })
    },
    navigate(direction) {
      const visible = visibleTermsFor()
      if (visible.length === 0) return { ok: false, error: 'no-visible-terms' }
      const currentIndex = visible.findIndex((term) => term.id === state.currentTermId)
      const start = currentIndex < 0 ? 0 : currentIndex
      const nextIndex = (start + Math.sign(Number(direction) || 0) + visible.length) % visible.length
      const next = { ...state, currentTermId: visible[nextIndex].id, cardFlipped: false }
      if (!state.searchQuery.trim()) saveSession(next)
      publish(next)
      return { ok: true }
    },
    setCurrentTerm(termId) {
      if (!cardsById.has(termId)) return { ok: false, error: 'unknown-term' }
      if (!visibleTermsFor().some((term) => term.id === termId)) return { ok: false, error: 'term-not-visible' }
      const next = { ...state, currentTermId: termId, cardFlipped: false }
      if (!state.searchQuery.trim()) saveSession(next)
      publish(next)
      return { ok: true }
    },
    toggleCard() {
      if (!state.currentTermId) return { ok: false, error: 'no-current-term' }
      publish({ ...state, cardFlipped: !state.cardFlipped })
      return { ok: true, cardFlipped: state.cardFlipped }
    },
    setLearningStatus(termId, status) {
      if (!cardsById.has(termId)) return { ok: false, error: 'unknown-term' }
      if (!learningStatuses.has(status)) return { ok: false, error: 'unknown-learning-status' }
      if (state.statuses[termId] === status) {
        if (state.persistence.ok) return { ok: true, unchanged: true }
        let retry
        try {
          retry = persistStatuses(state.statuses) ?? { ok: false, error: 'storage-write-failed' }
        } catch {
          retry = { ok: false, error: 'storage-write-failed' }
        }
        publish({ ...state, persistence: { ok: retry.ok, error: retry.error ?? null } })
        return retry.ok ? { ok: true, unchanged: true } : { ok: false, error: retry.error ?? 'storage-write-failed' }
      }

      const previousVisible = visibleTermsFor()
      const previousIndex = previousVisible.findIndex((term) => term.id === state.currentTermId)
      const nextStatuses = { ...state.statuses, [termId]: status }
      let persistence
      try {
        persistence = persistStatuses(nextStatuses) ?? { ok: false, error: 'storage-write-failed' }
      } catch {
        persistence = { ok: false, error: 'storage-write-failed' }
      }
      const nextState = { ...state, statuses: nextStatuses, persistence: { ok: persistence.ok, error: persistence.error ?? null } }
      const nextVisible = visibleTermsFor(nextState)
      if (!nextVisible.some((term) => term.id === nextState.currentTermId)) {
        const nextIndex = Math.min(Math.max(previousIndex, 0), nextVisible.length - 1)
        nextState.currentTermId = nextVisible[nextIndex]?.id ?? null
        nextState.cardFlipped = false
      }
      if (nextState.currentTermId !== state.currentTermId && nextState.currentTermId) saveSession(nextState)
      publish(nextState)
      return persistence.ok ? { ok: true } : { ok: false, error: persistence.error ?? 'storage-write-failed' }
    },
  })

  function rebuildCollections(nextModules, nextCards) {
    moduleList = nextModules.map(cloneAndFreeze)
    cards = nextCards.map(cloneAndFreeze)
    cardsById = new Map(cards.map((card) => [card.id, card]))
    modulesById = new Map(moduleList.map((module) => [module.id, module]))
  }

  function personalActionError(message) {
    publish({ ...state, personalNotice: message, personalNoticeError: true })
    return { ok: false, error: message }
  }
}

function isValidSession(session, cardsById, modulesById) {
  if (!session || typeof session.moduleId !== 'string' || typeof session.termId !== 'string') return false
  const term = cardsById.get(session.termId)
  return modulesById.has(session.moduleId) && Boolean(term && term.moduleId === session.moduleId)
}

/** Use one filter implementation for current and candidate state snapshots. */
function filterTerms(cards, filters) {
  const query = filters.searchQuery.trim().toLocaleLowerCase()
  return cards.filter((term) => {
    if (filters.selectedModuleId !== 'all' && term.moduleId !== filters.selectedModuleId) return false
    if (filters.topicFilter !== 'all' && !term.topicIds.includes(filters.topicFilter)) return false
    if (query && !`${term.term} ${term.definition}`.toLocaleLowerCase().includes(query)) return false
    if (filters.statusFilter !== 'all' && (filters.statuses[term.id] ?? 'unreviewed') !== filters.statusFilter) return false
    return true
  })
}

/** Clone and freeze the JSON-shaped glossary record to isolate nested metadata. */
function cloneAndFreeze(value) {
  if (Array.isArray(value)) return Object.freeze(value.map(cloneAndFreeze))
  if (value && typeof value === 'object') {
    return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, item]) => [key, cloneAndFreeze(item)])))
  }
  return value
}

/** Return a frozen public snapshot, including its nested state records. */
function freezeSnapshot(snapshot) {
  return Object.freeze({
    ...snapshot,
    conceptDrafts: Object.freeze(Object.fromEntries(Object.entries(snapshot.conceptDrafts).map(([id, draft]) => [id, Object.freeze({ ...draft })]))),
    statuses: Object.freeze({ ...snapshot.statuses }),
    persistence: Object.freeze({ ...snapshot.persistence }),
    sessionPosition: snapshot.sessionPosition ? Object.freeze({ ...snapshot.sessionPosition }) : null,
    sessionPersistence: Object.freeze({ ...snapshot.sessionPersistence }),
  })
}
