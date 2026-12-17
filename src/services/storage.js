export const DEMO_PROGRESS_KEY = 'architects-pocket:demo-progress:v1'
export const LEARNING_PROGRESS_KEY = 'architects-pocket:learning-progress:v1'
export const USER_GLOSSARY_KEY = 'architects-pocket:user-glossary:v1'
export const STUDY_SESSION_KEY = 'architects-pocket:study-session:v1'

const validStatuses = new Set(['mastered', 'study-again'])

/** @typedef {{ ok: true, statuses: Record<string, 'mastered'|'study-again'>, warning?: string } | { ok: false, statuses: Record<string, never>, error: string }} ReadResult */
/** @typedef {{ key: string, raw: string|null, ready: boolean }} StorageSnapshot */

/** Create one snapshot per key and application instance. */
export function createStorageSnapshot(key) {
  return { key, raw: /** @type {string|null} */ (null), ready: false }
}

/** @param {StorageSnapshot|undefined} snapshot @param {string} key @param {string|null} raw */
function remember(snapshot, key, raw) {
  if (snapshot && snapshot.key === key) {
    snapshot.raw = raw
    snapshot.ready = true
  }
}

/** @param {StorageSnapshot|undefined} snapshot */
function invalidate(snapshot) {
  if (snapshot) snapshot.ready = false
}

/** Check immediately before writing; localStorage does not provide an atomic compare-and-swap. */
function guardedWrite(key, value, snapshot, getStorage, writeError) {
  if (!snapshot?.ready || snapshot.key !== key) return { ok: false, error: 'storage-read-required' }
  try {
    const storage = getStorage()
    if (storage.getItem(key) !== snapshot.raw) return { ok: false, error: 'storage-conflict' }
    const raw = JSON.stringify(value)
    storage.setItem(key, raw)
    snapshot.raw = raw
    return { ok: true }
  } catch {
    return { ok: false, error: writeError }
  }
}

/** Get browser storage lazily so security restrictions are caught by callers. */
function browserStorage() {
  return globalThis.localStorage
}

/**
 * Read and sanitize a versioned progress record. Invalid IDs/statuses never enter state.
 * @param {{ key?: string, validIds: Iterable<string>, getStorage?: () => Storage, snapshot?: StorageSnapshot }} options
 * @returns {ReadResult}
 */
export function readProgress({ key = DEMO_PROGRESS_KEY, validIds, getStorage = browserStorage, snapshot }) {
  invalidate(snapshot)
  try {
    const storage = getStorage()
    const raw = storage.getItem(key)
    if (raw === null) {
      remember(snapshot, key, raw)
      return { ok: true, statuses: {} }
    }

    const parsed = JSON.parse(raw)
    if (!parsed || parsed.schemaVersion !== 1 || !parsed.statuses || typeof parsed.statuses !== 'object' || Array.isArray(parsed.statuses)) {
      return { ok: false, statuses: {}, error: 'invalid-format' }
    }

    const ids = new Set(validIds)
    const statuses = {}
    let ignored = false
    for (const [id, status] of Object.entries(parsed.statuses)) {
      if (!ids.has(id) || !validStatuses.has(status)) {
        ignored = true
        continue
      }
      statuses[id] = status
    }

    remember(snapshot, key, raw)
    return ignored
      ? { ok: true, statuses, warning: 'invalid-records-ignored' }
      : { ok: true, statuses }
  } catch (error) {
    return { ok: false, statuses: {}, error: error instanceof SyntaxError ? 'invalid-json' : 'storage-unavailable' }
  }
}

/**
 * Overlay validated statuses on the original envelope, preserving unknown records and fields.
 * @param {{ key?: string, statuses: Record<string, string>, validIds: Iterable<string>, getStorage?: () => Storage, snapshot?: StorageSnapshot }} options
 */
export function writeProgress({ key = DEMO_PROGRESS_KEY, statuses, validIds, getStorage = browserStorage, snapshot }) {
  const ids = new Set(validIds)
  for (const [id, status] of Object.entries(statuses)) {
    if (!ids.has(id) || !validStatuses.has(status)) return { ok: false, error: 'invalid-progress' }
  }

  if (!snapshot?.ready || snapshot.key !== key) return { ok: false, error: 'storage-read-required' }
  const previous = snapshot.raw === null ? { schemaVersion: 1, statuses: {} } : JSON.parse(snapshot.raw)
  return guardedWrite(key, { ...previous, statuses: { ...previous.statuses, ...statuses } }, snapshot, getStorage, 'storage-write-failed')
}

/**
 * Read the last study position without restoring transient search or card orientation.
 * @param {{ modules: Array<{id:string}>, terms: Array<{id:string,moduleId:string}>, getStorage?: () => Storage, snapshot?: StorageSnapshot }} options
 */
export function readStudySession({ modules, terms, getStorage = browserStorage, snapshot }) {
  invalidate(snapshot)
  try {
    const raw = getStorage().getItem(STUDY_SESSION_KEY)
    if (raw === null) {
      remember(snapshot, STUDY_SESSION_KEY, raw)
      return { ok: true, session: null }
    }
    const parsed = JSON.parse(raw)
    if (!parsed || parsed.schemaVersion !== 1 || typeof parsed.moduleId !== 'string' || typeof parsed.termId !== 'string') {
      return { ok: false, session: null, error: 'invalid-session-format' }
    }
    const term = terms.find((item) => item.id === parsed.termId)
    if (!modules.some((module) => module.id === parsed.moduleId) || !term || term.moduleId !== parsed.moduleId) {
      return { ok: false, session: null, error: 'invalid-session-reference' }
    }
    remember(snapshot, STUDY_SESSION_KEY, raw)
    return { ok: true, session: { moduleId: parsed.moduleId, termId: parsed.termId } }
  } catch (error) {
    return { ok: false, session: null, error: error instanceof SyntaxError ? 'invalid-session-json' : 'storage-unavailable' }
  }
}

/** Save a validated position while retaining unrecognized envelope fields.
 * @param {{ moduleId: string, termId: string, modules: Array<{id:string}>, terms: Array<{id:string,moduleId:string}>, getStorage?: () => Storage, snapshot?: StorageSnapshot }} options
 */
export function writeStudySession({ moduleId, termId, modules, terms, getStorage = browserStorage, snapshot }) {
  const term = terms.find((item) => item.id === termId)
  if (!modules.some((module) => module.id === moduleId) || !term || term.moduleId !== moduleId) {
    return { ok: false, error: 'invalid-session-reference' }
  }
  if (!snapshot?.ready || snapshot.key !== STUDY_SESSION_KEY) return { ok: false, error: 'storage-read-required' }
  const previous = snapshot.raw === null ? { schemaVersion: 1 } : JSON.parse(snapshot.raw)
  return guardedWrite(STUDY_SESSION_KEY, { ...previous, moduleId, termId }, snapshot, getStorage, 'session-write-failed')
}

/** Read a JSON storage record without modifying the stored bytes on failure.
 * @param {{key: string, getStorage?: () => Storage, snapshot?: StorageSnapshot}} options
 */
export function readJsonRecord({ key, getStorage = browserStorage, snapshot }) {
  invalidate(snapshot)
  try {
    const raw = getStorage().getItem(key)
    if (raw === null) {
      remember(snapshot, key, raw)
      return { ok: true, value: null, missing: true }
    }
    const value = JSON.parse(raw)
    remember(snapshot, key, raw)
    return { ok: true, value, missing: false }
  } catch (error) {
    return { ok: false, value: null, missing: false, error: error instanceof SyntaxError ? 'invalid-json' : 'storage-unavailable' }
  }
}

/** Serialize and persist one JSON record; validation belongs to the domain service.
 * @param {{key: string, value: unknown, getStorage?: () => Storage, snapshot?: StorageSnapshot}} options
 */
export function writeJsonRecord({ key, value, getStorage = browserStorage, snapshot }) {
  return guardedWrite(key, value, snapshot, getStorage, 'storage-write-failed')
}
