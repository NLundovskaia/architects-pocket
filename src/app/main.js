import { createAppStore } from '../state/app-state.js'
import { bindAppEvents, restoreRoute } from '../ui/events.js'
import { renderApp, renderInitialization } from '../ui/render.js'
import { loadCourseGlossary } from '../services/glossary-data.js'
import { loadPersonalGlossary, savePersonalGlossary } from '../services/personal-glossary.js'
import { LEARNING_PROGRESS_KEY, USER_GLOSSARY_KEY, STUDY_SESSION_KEY, createStorageSnapshot, readProgress, readStudySession, writeProgress, writeStudySession } from '../services/storage.js'

const root = document.querySelector('#app')
if (!root) throw new Error('Application root element was not found')

let isLoading = false
let appStore = null
let unsubscribe = null

root.addEventListener('click', (event) => {
  const retryButton = event.target.closest('[data-action="retry"]')
  if (retryButton && root.contains(retryButton)) initializeCourse()
})

initializeCourse()

async function initializeCourse() {
  if (isLoading) return
  isLoading = true
  renderInitialization(root, { status: 'loading' })

  const result = await loadCourseGlossary()
  isLoading = false
  if (!result.ok) {
    renderInitialization(root, { status: 'error', error: result.error })
    return
  }
  if (result.terms.length === 0) {
    renderInitialization(root, { status: 'empty' })
    return
  }

  const personalSnapshot = createStorageSnapshot(USER_GLOSSARY_KEY)
  const progressSnapshot = createStorageSnapshot(LEARNING_PROGRESS_KEY)
  const sessionSnapshot = createStorageSnapshot(STUDY_SESSION_KEY)
  const personal = loadPersonalGlossary({ builtInModules: result.modules, builtInTerms: result.terms, snapshot: personalSnapshot })
  const modules = [...result.modules, ...personal.modules]
  const terms = [...result.terms, ...personal.terms]
  let activeModules = modules
  let activeTerms = terms
  let termIds = activeTerms.map((term) => term.id)
  const restored = readProgress({ key: LEARNING_PROGRESS_KEY, validIds: termIds, snapshot: progressSnapshot })
  const restoredSession = readStudySession({ modules, terms, snapshot: sessionSnapshot })
  const progressNotice = !restored.ok
    ? ['invalid-json', 'invalid-format'].includes(restored.error)
      ? 'Saved course progress is invalid and was preserved. Progress changes cannot be saved in this session.'
      : 'Course progress could not be read. Progress changes cannot be saved in this session.'
    : restored.warning
      ? 'Some saved progress records are not recognized by this glossary; they are preserved but not displayed.'
      : null
  const sessionNotice = !restoredSession.ok
    ? restoredSession.error === 'storage-unavailable'
      ? 'The saved study position could not be read. Position changes cannot be saved in this session.'
      : 'The saved study position is outdated or corrupted and was preserved. Position changes cannot be saved in this session.'
    : null
  const storageNotice = [progressNotice, sessionNotice, personal.warning].filter(Boolean).join(' ')

  appStore = createAppStore({
    terms,
    modules,
    initialPersonalGlossary: personal.dataset,
    personalGlossaryWritable: personal.writable,
    persistPersonalGlossary: (dataset) => {
      const saved = savePersonalGlossary(dataset, { builtInModules: result.modules, builtInTerms: result.terms, snapshot: personalSnapshot })
      if (saved.ok) {
        activeModules = [...result.modules, ...dataset.modules]
        activeTerms = [...result.terms, ...dataset.terms]
        termIds = activeTerms.map((term) => term.id)
      }
      return saved
    },
    initialStatuses: restored.statuses,
    initialSession: restoredSession.session,
    initialStorageNotice: storageNotice,
    initialPersonalNotice: personal.warning,
    persistStatuses: (statuses) => writeProgress({ key: LEARNING_PROGRESS_KEY, statuses, validIds: termIds, snapshot: progressSnapshot }),
    persistSession: (session) => writeStudySession({ ...session, modules: activeModules, terms: activeTerms, snapshot: sessionSnapshot }),
  })

  const currentUrl = new URL(globalThis.location.href)
  if (!currentUrl.hash) {
    currentUrl.hash = 'home'
    globalThis.history.replaceState({ view: 'home' }, '', currentUrl)
  }
  if (unsubscribe) unsubscribe()
  unsubscribe = appStore.subscribe(() => renderApp(root, appStore))
  if (!root.dataset.eventsBound) {
    bindAppEvents(root, appStore)
    root.dataset.eventsBound = 'true'
  }
  restoreRoute(appStore)
  renderApp(root, appStore)
}
