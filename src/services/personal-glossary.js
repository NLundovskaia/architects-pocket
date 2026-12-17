import { USER_GLOSSARY_KEY, readJsonRecord, writeJsonRecord } from './storage.js'
import { validateGlossaryDatasets } from './glossary-validation.js'

export const MAX_MODULE_NAME_LENGTH = 80
export const MAX_TERM_LENGTH = 160
export const MAX_DEFINITION_LENGTH = 8000
export const USER_MODULE_ID_PREFIX = 'user-module:'
export const USER_CONCEPT_ID_PREFIX = 'user-concept:'

export function createEmptyPersonalGlossary() {
  return { schemaVersion: 1, modules: [], terms: [] }
}

/**
 * Load personal data without replacing malformed stored bytes. Invalid data results in a read-only outcome.
 * @param {{builtInModules: Array<object>, builtInTerms: Array<object>, demoIds?: string[], getStorage?: () => Storage, snapshot?: import('./storage.js').StorageSnapshot}} options
 */
export function loadPersonalGlossary({ builtInModules, builtInTerms, demoIds = [], getStorage, snapshot }) {
  const stored = readJsonRecord({ key: USER_GLOSSARY_KEY, getStorage, snapshot })
  if (!stored.ok) {
    return {
      ok: true,
      writable: false,
      dataset: createEmptyPersonalGlossary(),
      modules: [],
      terms: [],
      warning: stored.error === 'invalid-json'
        ? 'Personal glossary data is corrupted and was preserved. Personal glossary changes are disabled until it is repaired.'
        : 'Personal glossary storage is unavailable. Personal glossary changes are disabled.',
      error: stored.error,
    }
  }

  const dataset = stored.missing ? createEmptyPersonalGlossary() : stored.value
  const validation = validatePersonalGlossary(dataset, { builtInModules, builtInTerms, demoIds })
  if (!validation.valid) {
    if (snapshot) snapshot.ready = false
    return {
      ok: true,
      writable: false,
      dataset: createEmptyPersonalGlossary(),
      modules: [],
      terms: [],
      warning: 'Saved personal glossary data failed validation and was preserved. Personal glossary changes are disabled.',
      error: 'invalid-personal-glossary',
      details: validation.errors,
    }
  }

  return { ok: true, writable: true, dataset, modules: dataset.modules, terms: dataset.terms, warning: null }
}

/** Validate user-owned records together with known built-in identity/provenance. */
export function validatePersonalGlossary(dataset, { builtInModules = [], builtInTerms = [], demoIds = [] } = {}) {
  const base = validateGlossaryDatasets([dataset], {
    knownModules: builtInModules,
    knownTermIds: [...builtInTerms.map((term) => term.id), ...demoIds],
    allowUserCreatedProvenance: true,
  })
  const errors = [...base.errors]
  if (!isObject(dataset)) return { valid: false, errors }
  if (!Array.isArray(dataset.modules) || !Array.isArray(dataset.terms)) return { valid: false, errors }

  // A newly shipped course module must not invalidate previously saved personal content
  // solely because its display title matches a user-created module. Creation actions
  // still check against the complete live module list before appending new modules.
  const allTitles = new Set()
  for (const [index, module] of dataset.modules.entries()) {
    if (!isObject(module)) continue
    if (typeof module.id !== 'string' || !module.id.startsWith(USER_MODULE_ID_PREFIX)) errors.push(`personal.modules[${index}].id must use the ${USER_MODULE_ID_PREFIX} namespace.`)
    if (module.sourceDocument !== 'user-created') errors.push(`personal.modules[${index}].sourceDocument must be user-created.`)
    if (typeof module.title === 'string' && module.title.length > MAX_MODULE_NAME_LENGTH) errors.push(`personal.modules[${index}].title exceeds ${MAX_MODULE_NAME_LENGTH} characters.`)
    const titleKey = normalizeName(module.title)
    if (allTitles.has(titleKey)) errors.push(`personal.modules[${index}].title duplicates an existing module name.`)
    allTitles.add(titleKey)
  }

  const validModuleIds = new Set([...builtInModules.map((module) => module.id), ...dataset.modules.filter(isObject).map((module) => module.id)])
  for (const [index, term] of dataset.terms.entries()) {
    if (!isObject(term)) continue
    if (typeof term.id !== 'string' || !term.id.startsWith(USER_CONCEPT_ID_PREFIX)) errors.push(`personal.terms[${index}].id must use the ${USER_CONCEPT_ID_PREFIX} namespace.`)
    if (term.source?.document !== 'user-created') errors.push(`personal.terms[${index}].source.document must be user-created.`)
    if (term.source?.section !== 'Personal glossary') errors.push(`personal.terms[${index}].source.section must be Personal glossary.`)
    if (typeof term.term === 'string' && term.term.length > MAX_TERM_LENGTH) errors.push(`personal.terms[${index}].term exceeds ${MAX_TERM_LENGTH} characters.`)
    if (typeof term.definition === 'string' && term.definition.length > MAX_DEFINITION_LENGTH) errors.push(`personal.terms[${index}].definition exceeds ${MAX_DEFINITION_LENGTH} characters.`)
    if (!validModuleIds.has(term.moduleId)) errors.push(`personal.terms[${index}].moduleId does not reference a built-in or personal module.`)
  }

  return { valid: errors.length === 0, errors, termCount: dataset.terms.length }
}

/** Save only fully valid, append-only personal data after a successful validated read.
 * @param {any} dataset
 * @param {{builtInModules?: Array<any>, builtInTerms?: Array<any>, demoIds?: string[], getStorage?: () => Storage, snapshot?: import('./storage.js').StorageSnapshot}} options
 */
export function savePersonalGlossary(dataset, options = {}) {
  const validation = validatePersonalGlossary(dataset, options)
  if (!validation.valid) return { ok: false, error: 'invalid-personal-glossary', details: validation.errors }
  const snapshot = options.snapshot
  if (!snapshot?.ready || snapshot.key !== USER_GLOSSARY_KEY) return { ok: false, error: 'storage-read-required' }
  const previous = snapshot.raw === null ? createEmptyPersonalGlossary() : JSON.parse(snapshot.raw)
  const unchanged = (value, candidate) => JSON.stringify(value) === JSON.stringify(candidate)
  if (Object.entries(previous).some(([key, value]) => key !== 'modules' && key !== 'terms' && !unchanged(value, dataset[key])) ||
      previous.modules.some((module, index) => !unchanged(module, dataset.modules[index])) ||
      previous.terms.some((term, index) => !unchanged(term, dataset.terms[index]))) {
    return { ok: false, error: 'personal-records-modified' }
  }
  return writeJsonRecord({ key: USER_GLOSSARY_KEY, value: dataset, getStorage: options.getStorage, snapshot })
}

/** Generate a collision-checked opaque ID; IDs do not depend on names, order, or array position. */
export function generatePersonalId(kind, existingIds = [], cryptoApi = globalThis.crypto) {
  const prefix = kind === 'module' ? USER_MODULE_ID_PREFIX : USER_CONCEPT_ID_PREFIX
  const known = new Set(existingIds)
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function') return { ok: false, error: 'secure-random-unavailable' }
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const id = `${prefix}${cryptoApi.randomUUID()}`
    if (!known.has(id)) return { ok: true, id }
  }
  return { ok: false, error: 'id-collision' }
}

export function normalizePersonalTerm(value) {
  return String(value).trim().replace(/\s+/g, ' ').toLocaleLowerCase()
}

export function normalizePersonalDefinition(value) {
  return String(value).trim().replace(/\s+/g, ' ')
}

function normalizeName(value) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').toLocaleLowerCase() : ''
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
