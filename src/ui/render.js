/** Render the stable application shell and the active Home or Study view. */
export function renderApp(root, store) {
  if (root.dataset.initialized !== 'true') {
    root.innerHTML = `
      <header class="topbar">
        <a class="brand" href="#home" data-action="home" aria-label="Architect's Pocket home"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M4 19 11.2 5h1.7L20 19h-3.1l-1.6-3.2H8.7L7.1 19H4Zm5.9-5.7h4.1L11.9 9l-2 4.3Z"/></svg></span><span>Architect's Pocket</span></a>
        <span class="mode-label">ARCHITECTURE LEARNING</span>
      </header>
      <main class="layout" data-view-container></main>
      <footer class="page-footer"><span>Thoughtful practice for complex systems.</span><span>PRIVATE BY DESIGN</span></footer>`
    root.dataset.initialized = 'true'
  }

  const state = store.getState()
  const viewContainer = root.querySelector('[data-view-container]')
  const viewKey = state.view === 'new-concept' ? `${state.view}:${state.selectedModuleId}` : state.view
  const viewChanged = root.dataset.renderedView !== viewKey
  const homeChanged = state.view === 'home' && root.dataset.homeRevision !== String(state.homeRevision)

  if (viewChanged || homeChanged) {
    const hadFocus = root.contains(document.activeElement) && document.activeElement !== document.body
    viewContainer.innerHTML = state.view === 'home' ? renderHome(store) : state.view === 'study' ? renderStudyShell(store) : renderAuthoring(store)
    root.dataset.renderedView = viewKey
    if (state.view === 'home') root.dataset.homeRevision = String(state.homeRevision)
    if (hadFocus) {
      const target = viewContainer.querySelector('[data-view-heading]')
      if (viewChanged) target?.focus()
    }
  }

  if (state.view === 'home') updateHomeNotices(root, state)
  if (state.view === 'study') updateStudyView(root, store)
  if (state.view === 'new-module' || state.view === 'new-concept') updateAuthoringNotice(root, store)
}

function renderHome(store) {
  const progress = store.getProgress()
  const modules = store.getModules()
  const resumeAvailable = store.hasResumePosition()
  const sessionModule = resumeAvailable ? modules.find((module) => module.id === store.getState().sessionPosition.moduleId) : null
  const sessionTerm = resumeAvailable ? store.getResumeTerm() : null
  const moduleCards = modules.map((module, index) => {
    const moduleProgress = store.getModuleProgress(module.id)
    return `<button class="module-card" type="button" data-action="start-module" data-module-id="${escapeAttribute(module.id)}" aria-label="Study module ${index + 1}: ${escapeAttribute(module.title)}. ${moduleProgress.total} concepts, ${moduleProgress.mastered} mastered, ${moduleProgress.percentage}% complete.">
      <span class="module-card-top"><span class="module-number">MODULE ${String(index + 1).padStart(2, '0')}</span><span class="module-card-count">${moduleProgress.total} concepts</span></span>
      <span class="module-card-title"><span>${escapeHtml(module.title)}</span><svg class="module-chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9 5 7 7-7 7"/></svg></span>
      <span class="module-card-progress"><span>${moduleProgress.mastered} mastered</span><strong>${moduleProgress.percentage}%</strong></span>
      <span class="module-progress-track" aria-hidden="true"><span style="width:${moduleProgress.percentage}%"></span></span>
    </button>`
  }).join('')

  return `<section class="home-view" aria-labelledby="home-title">
    <div class="home-intro"><p class="eyebrow">YOUR LEARNING SPACE</p><h1 id="home-title" data-view-heading tabindex="-1">Master architecture concepts.</h1><p class="lead">Explore key terminology, study flashcards, and track your learning progress.</p></div>
    <section class="dashboard-progress" aria-labelledby="overall-progress-title">
      <div class="dashboard-progress-main"><div class="dashboard-progress-heading"><div><p class="eyebrow">OVERALL PROGRESS</p><h2 id="overall-progress-title">Your learning journey</h2></div><div class="dashboard-percent"><span>${progress.percentage}</span><small>%</small></div></div>
        <div class="progress-track progress-track--large" role="progressbar" aria-label="Overall concepts mastered" aria-valuemin="0" aria-valuemax="${Math.max(1, progress.total)}" aria-valuenow="${progress.mastered}"><span class="progress-fill" style="width:${progress.percentage}%"></span></div>
        <dl class="dashboard-stats"><div><dt>Total concepts</dt><dd>${progress.total}</dd></div><div><dt>Mastered</dt><dd>${progress.mastered}</dd></div><div><dt>Remaining</dt><dd>${progress.remaining}</dd></div></dl>
      </div>
      <div class="continue-panel">${resumeAvailable
        ? `<p class="eyebrow">PICK UP WHERE YOU LEFT OFF</p><h3>${escapeHtml(sessionTerm?.term ?? 'Continue studying')}</h3><p>${escapeHtml(sessionModule?.title ?? '')}</p><button class="button button--primary" type="button" data-action="continue">Continue learning <span aria-hidden="true">→</span></button>`
        : `<p class="eyebrow">READY WHEN YOU ARE</p><h3>Start with any concept</h3><p>Study on this device.</p><button class="button button--primary" type="button" data-action="start-all">Start learning <span aria-hidden="true">→</span></button>`}
      </div>
    </section>
    <section class="modules-section" aria-labelledby="modules-title"><div class="section-heading section-heading--home"><div><p class="eyebrow">THE COURSE</p><h2 id="modules-title">Learning modules</h2></div><div class="heading-actions"><button class="button button--secondary" type="button" data-action="new-module">New module</button><button class="button button--secondary" type="button" data-action="start-all">Study all ${progress.total} concepts</button></div></div><div class="module-grid">${moduleCards}</div></section>
    <p class="notice" data-personal-notice role="status" aria-live="polite"${store.getState().personalNotice ? '' : ' hidden'}></p>
    <p class="storage-notice" data-storage-notice role="status" aria-live="polite">${escapeHtml(storageNoticeText(store.getState(), true))}</p>
  </section>`
}

function updateHomeNotices(root, state) {
  const notice = root.querySelector('[data-personal-notice]')
  if (notice) {
    notice.textContent = state.personalNotice ?? ''
    notice.hidden = !state.personalNotice
    notice.classList.toggle('notice--error', Boolean(state.personalNoticeError))
  }
  const storageNotice = root.querySelector('[data-storage-notice]')
  if (storageNotice) storageNotice.textContent = storageNoticeText(state, true)
}

function renderAuthoring(store) {
  const state = store.getState()
  const isModule = state.view === 'new-module'
  const disabled = store.isPersonalGlossaryWritable() ? '' : 'disabled'
  const module = store.getSelectedModule()
  const draft = state.conceptDrafts[state.selectedModuleId] ?? { term: '', definition: '' }
  return `<section class="authoring-view" aria-labelledby="authoring-title">
    <button class="back-link" type="button" data-action="${isModule ? 'home' : 'cancel-concept'}"><span aria-hidden="true">←</span> ${isModule ? 'Back to modules' : 'Back to study'}</button>
    <div class="authoring-content"><p class="eyebrow">YOUR PRIVATE LIBRARY</p><h1 id="authoring-title" data-view-heading tabindex="-1">${isModule ? 'New module' : 'New concept'}</h1>
      <p class="personal-library-intro">Your content is saved separately on this device and does not change the course glossary.</p>
      <p class="notice" data-personal-notice role="status" aria-live="polite"></p>
      <form class="authoring-form" data-action="${isModule ? 'create-module-form' : 'create-concept-form'}">
        ${isModule ? `<label for="personal-module-title">Module name</label><input id="personal-module-title" name="title" data-draft="module" type="text" maxlength="80" value="${escapeAttribute(state.moduleDraft)}" required ${disabled} />` : `<p class="authoring-module"><span>Learning module</span><strong>${escapeHtml(module?.title ?? '')}</strong></p><label for="personal-concept-term">Concept name</label><input id="personal-concept-term" name="term" data-draft="concept" type="text" maxlength="160" value="${escapeAttribute(draft.term)}" required ${disabled} /><label for="personal-concept-definition">Definition</label><textarea id="personal-concept-definition" name="definition" data-draft="concept" rows="4" maxlength="8000" required ${disabled}>${escapeHtml(draft.definition)}</textarea>`}
        <div class="authoring-actions"><button class="button button--primary" type="submit" ${disabled}>${isModule ? 'Create module' : 'Add concept'}</button><button class="button button--secondary" type="button" data-action="${isModule ? 'home' : 'cancel-concept'}">Cancel</button></div>
      </form>
    </div>
  </section>`
}

function updateAuthoringNotice(root, store) {
  const notice = root.querySelector('[data-personal-notice]')
  if (!notice) return
  const state = store.getState()
  notice.textContent = state.personalNotice ?? (store.isPersonalGlossaryWritable() ? 'Your personal glossary is stored separately from course learning progress.' : 'Personal glossary storage is read-only. Saved data has not been changed.')
  notice.classList.toggle('notice--error', state.personalNoticeError || !store.isPersonalGlossaryWritable())
}

function renderStudyShell(store) {
  return `<section class="study-view" aria-labelledby="study-title">
    <div class="study-view-header"><button class="back-link" type="button" data-action="home"><span aria-hidden="true">←</span> Back to modules</button><div class="study-view-title"><h1 id="study-title" data-view-heading data-session-title tabindex="-1">All architecture concepts</h1><button class="button button--secondary" type="button" data-action="new-concept">New concept</button></div></div>
    <div class="study-layout" aria-label="Flashcard study area">
      <div class="study-main">
        <div class="section-heading section-heading--study"><div class="study-filters"><label class="module-field"><span>Study scope</span><select data-action="module"><option value="all">All concepts</option></select></label><div class="search-field"><label class="visually-hidden" for="concept-search">Find a concept</label><svg class="search-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg><input id="concept-search" data-action="search" type="search" placeholder="Find a concept" autocomplete="off" /><button class="search-clear" type="button" data-action="clear-search" aria-label="Clear search" hidden><span aria-hidden="true">×</span></button></div></div></div>
        <article class="flashcard-scene" data-card-scene aria-label="Current flashcard" aria-live="polite"></article>
        <div class="card-actions"><button class="button button--quiet" type="button" data-action="previous" aria-label="Previous card">← <span>Previous</span></button><div class="status-actions" aria-label="Set learning status"><button class="button button--status" type="button" data-action="status" data-status="mastered" aria-pressed="false">Mastered</button><button class="button button--status" type="button" data-action="status" data-status="study-again" aria-pressed="false">Study again</button></div><button class="button button--quiet" type="button" data-action="next" aria-label="Next card"><span>Next</span> →</button></div>
        <div data-persistence-notice></div>
      </div>
      ${renderProgressPanel()}
    </div>
    <div data-storage-notice></div>
  </section>`
}

function renderProgressPanel() {
  return `<aside class="progress-panel" aria-labelledby="progress-title"><div class="panel-heading"><p class="eyebrow">OVERALL LEARNING</p><h2 id="progress-title">Your progress</h2></div><div class="progress-summary"><span class="progress-percent"><span data-progress-number>0</span><span>%</span></span><span class="progress-caption">mastered</span></div><div class="progress-track" data-progressbar role="progressbar" aria-label="Overall course cards mastered" aria-valuemin="0" aria-valuemax="1" aria-valuenow="0"><span class="progress-fill" data-progress-fill style="width:0%"></span></div><dl class="stats-list"><div><dt>Total cards</dt><dd data-total>0</dd></div><div><dt>Mastered</dt><dd data-mastered>0</dd></div><div><dt>Remaining</dt><dd data-remaining>0</dd></div><div><dt>Study again</dt><dd data-study-again>0</dd></div></dl><section class="module-progress" data-module-progress hidden aria-label="Selected module progress"><p class="eyebrow" data-module-progress-title></p><div class="module-progress-summary"><span data-module-progress-percent>0%</span><span> mastered in this module</span></div><div class="module-progress-track" role="progressbar" data-module-progressbar aria-label="Selected module cards mastered" aria-valuemin="0" aria-valuemax="1" aria-valuenow="0"><span data-module-progress-fill></span></div><dl class="module-stats"><div><dt>Total</dt><dd data-module-total>0</dd></div><div><dt>Mastered</dt><dd data-module-mastered>0</dd></div><div><dt>Remaining</dt><dd data-module-remaining>0</dd></div><div><dt>Study again</dt><dd data-module-study-again>0</dd></div></dl></section><p class="storage-note">Saved on this device only</p></aside>`
}

function updateStudyView(root, store) {
  const state = store.getState()
  const visible = store.getVisibleTerms()
  const current = store.getCurrentTerm()
  const progress = store.getProgress()
  const currentIndex = visible.findIndex((term) => term.id === state.currentTermId)
  const scene = root.querySelector('[data-card-scene]')
  const currentId = current?.id ?? ''

  updateModuleSelector(root, store)
  const search = root.querySelector('[data-action="search"]')
  if (search.value !== state.searchQuery) search.value = state.searchQuery
  root.querySelector('[data-action="clear-search"]').hidden = state.searchQuery.length === 0
  root.querySelector('[data-session-title]').textContent = state.selectedModuleId === 'all'
    ? 'All architecture concepts'
    : store.getSelectedModule()?.title ?? 'Study module'
  root.querySelector('[data-action="new-concept"]').hidden = state.selectedModuleId === 'all'

  if (scene.dataset.termId !== currentId) {
    const moduleTitle = current ? store.getModules().find((module) => module.id === current.moduleId)?.title : ''
    scene.innerHTML = current ? renderCard(current, currentIndex, visible.length, moduleTitle) : renderEmptyCard(progress.total)
    scene.dataset.termId = currentId
  }
  if (current) updateCardState(scene, state, current)
  updateCardPositions(scene, currentIndex, visible.length)
  updateActions(root, current, state, visible.length)
  updateProgress(root, progress, store.getSelectedModuleProgress(), store.getSelectedModule()?.title ?? '')
  updateNotices(root, state)
}

function renderCard(term, index, total, title) {
  return `<div class="flashcard" data-action="flip" role="button" tabindex="0" aria-pressed="false" aria-roledescription="flashcard"><section class="card-face card-face--front" data-card-front aria-label="Term" aria-hidden="false"><p class="card-kicker">${escapeHtml(title)}</p><span class="card-side-label">TERM</span><h3>${escapeHtml(term.term)}</h3><span class="flip-hint">Select the card to reveal its definition</span><div class="card-meta"><span class="status-pill" data-card-status>Not reviewed</span><span class="card-position" data-card-position>CARD ${index + 1} / ${total}</span></div></section><section class="card-face card-face--back" data-card-back aria-label="Definition" aria-hidden="true" inert><p class="card-kicker">${escapeHtml(title)}</p><span class="definition-label">DEFINITION</span><p class="card-definition">${escapeHtml(term.definition)}</p><span class="flip-hint">Select the card to return to the term</span><div class="card-meta"><span class="status-pill" data-card-status>Not reviewed</span><span class="card-position" data-card-position>CARD ${index + 1} / ${total}</span></div></section></div>`
}

function renderEmptyCard(total) {
  const heading = total === 0 ? 'No glossary terms available' : 'No cards match these filters'
  const message = total === 0 ? 'There are currently no terms available in the validated course modules.' : 'Try a different search or filter.'
  return `<div class="flashcard flashcard--empty"><div class="empty-state"><span class="empty-mark" aria-hidden="true">—</span><h3>${heading}</h3><p>${message}</p></div></div>`
}

function updateCardState(scene, state, term) {
  const card = scene.querySelector('[data-action="flip"]')
  const front = scene.querySelector('[data-card-front]')
  const back = scene.querySelector('[data-card-back]')
  const flipped = state.cardFlipped
  const status = state.statuses[term.id] ?? 'unreviewed'
  card.classList.toggle('is-flipped', flipped)
  card.setAttribute('aria-pressed', String(flipped))
  card.setAttribute('aria-label', flipped ? `Show term: ${term.term}` : `Show definition for: ${term.term}`)
  front.setAttribute('aria-hidden', String(flipped))
  back.setAttribute('aria-hidden', String(!flipped))
  front.inert = flipped
  back.inert = !flipped
  for (const pill of scene.querySelectorAll('[data-card-status]')) {
    pill.className = `status-pill${status === 'mastered' ? ' status-pill--mastered' : status === 'study-again' ? ' status-pill--study-again' : ''}`
    pill.textContent = formatStatus(status)
  }
}

function updateCardPositions(scene, index, total) {
  for (const element of scene.querySelectorAll('[data-card-position]')) element.textContent = total > 0 ? `CARD ${index + 1} / ${total}` : ''
}

function updateActions(root, current, state, visibleCount) {
  root.querySelector('[data-action="previous"]').disabled = visibleCount < 2
  root.querySelector('[data-action="next"]').disabled = visibleCount < 2
  root.querySelector('.status-actions').hidden = !current
  root.querySelector('[data-action="module"]').value = state.selectedModuleId
  for (const button of root.querySelectorAll('button[data-action="status"]')) {
    const selected = current !== null && state.statuses[current.id] === button.dataset.status
    button.classList.toggle('is-selected', selected)
    button.setAttribute('aria-pressed', String(selected))
  }
}

function updateProgress(root, progress, moduleProgress, moduleTitle) {
  root.querySelector('[data-progress-number]').textContent = String(progress.percentage)
  root.querySelector('[data-progress-fill]').style.width = `${progress.percentage}%`
  const progressbar = root.querySelector('[data-progressbar]')
  progressbar.setAttribute('aria-valuemax', String(Math.max(1, progress.total)))
  progressbar.setAttribute('aria-valuenow', String(progress.mastered))
  root.querySelector('[data-total]').textContent = String(progress.total)
  root.querySelector('[data-mastered]').textContent = String(progress.mastered)
  root.querySelector('[data-remaining]').textContent = String(progress.remaining)
  root.querySelector('[data-study-again]').textContent = String(progress.studyAgain)
  const selected = root.querySelector('[data-module-progress]')
  selected.hidden = !moduleProgress
  if (!moduleProgress) return
  root.querySelector('[data-module-progress-title]').textContent = `SELECTED MODULE — ${moduleTitle}`
  root.querySelector('[data-module-progress-percent]').textContent = `${moduleProgress.percentage}%`
  root.querySelector('[data-module-total]').textContent = String(moduleProgress.total)
  root.querySelector('[data-module-mastered]').textContent = String(moduleProgress.mastered)
  root.querySelector('[data-module-remaining]').textContent = String(moduleProgress.remaining)
  root.querySelector('[data-module-study-again]').textContent = String(moduleProgress.studyAgain)
  root.querySelector('[data-module-progress-fill]').style.width = `${moduleProgress.percentage}%`
  const moduleBar = root.querySelector('[data-module-progressbar]')
  moduleBar.setAttribute('aria-valuemax', String(Math.max(1, moduleProgress.total)))
  moduleBar.setAttribute('aria-valuenow', String(moduleProgress.mastered))
}

function updateModuleSelector(root, store) {
  const select = root.querySelector('[data-action="module"]')
  if (select.dataset.optionsReady === 'true') return
  select.querySelector('option[value="all"]').textContent = `All concepts (${store.getProgress().total})`
  for (const [index, module] of store.getModules().entries()) {
    const option = document.createElement('option')
    option.value = module.id
    option.textContent = `Module ${index + 1} — ${module.title} (${store.getModuleProgress(module.id).total})`
    select.append(option)
  }
  select.dataset.optionsReady = 'true'
}

export function renderInitialization(root, { status, error = null }) {
  const isError = status === 'error'
  const heading = status === 'loading' ? 'Loading the course glossary…' : status === 'empty' ? 'No course terms are available' : error?.code === 'invalid-glossary' || error?.code === 'invalid-json' ? 'The course glossary could not be validated' : 'The course glossary could not be loaded'
  const description = status === 'loading' ? 'Checking the module files and source references before study begins.' : status === 'empty' ? 'The module files loaded successfully, but they contain no study terms.' : error?.message ?? 'An unexpected initialization error occurred.'
  const retry = isError && ['network-error', 'http-error', 'invalid-json', 'fetch-unavailable'].includes(error?.code) ? '<button class="button button--primary" type="button" data-action="retry">Retry loading</button>' : ''
  root.dataset.initialized = 'false'
  root.innerHTML = `<header class="topbar"><a class="brand" href="#home" data-action="home" aria-label="Architect's Pocket home"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M4 19 11.2 5h1.7L20 19h-3.1l-1.6-3.2H8.7L7.1 19H4Zm5.9-5.7h4.1L11.9 9l-2 4.3Z"/></svg></span><span>Architect's Pocket</span></a><span class="mode-label">ARCHITECTURE LEARNING</span></header><main class="layout initialization" aria-live="polite" aria-busy="${status === 'loading'}"><p class="eyebrow">COURSE GLOSSARY</p><h1 data-view-heading tabindex="-1">${escapeHtml(heading)}</h1><p class="lead">${escapeHtml(description)}</p>${status === 'loading' ? '<div class="loading-indicator" role="status">Loading modules…</div>' : ''}${retry}</main>`
}

function updateNotices(root, state) {
  root.querySelector('[data-persistence-notice]').innerHTML = state.persistence.ok ? '' : `<p class="notice notice--error" role="status">${escapeHtml(progressFailureText(state))}</p>`
  const storageNotice = root.querySelector('[data-storage-notice]')
  storageNotice.textContent = storageNoticeText(state)
  storageNotice.hidden = storageNotice.textContent.length === 0
}

function progressFailureText(state) {
  return state.persistence.error === 'storage-conflict'
    ? 'Progress changed in another tab. Your change is visible for this session, but was not saved.'
    : 'Your change is visible for this session, but could not be saved in this browser.'
}

function storageNoticeText(state, includeProgress = false) {
  const notices = []
  if (state.storageNotice) notices.push(state.storageNotice)
  if (!includeProgress && state.personalNoticeError && state.personalNotice && !state.storageNotice?.includes(state.personalNotice)) notices.push(state.personalNotice)
  if (includeProgress && !state.persistence.ok) notices.push(progressFailureText(state))
  if (!state.sessionPersistence.ok) notices.push(state.sessionPersistence.error === 'storage-conflict' ? 'The study position changed in another tab. Your last position was not saved.' : 'Your last study position could not be saved in this browser.')
  return notices.join(' ')
}

function formatStatus(status) {
  return status === 'mastered' ? 'Mastered' : status === 'study-again' ? 'Study again' : 'Not reviewed'
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character])
}
function escapeAttribute(value) { return escapeHtml(value) }
