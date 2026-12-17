/** @typedef {{ id: string, moduleId: string, term: string, definition: string, topicIds: string[] }} StudyTerm */

/**
 * Derive progress from terms and authoritative status records.
 * Unrecognized or missing statuses count as remaining; empty input is always safe.
 * @param {StudyTerm[]} terms
 * @param {Record<string, string>} statuses
 */
export function calculateProgress(terms, statuses) {
  const total = terms.length
  const mastered = terms.reduce((count, term) => count + (statuses[term.id] === 'mastered' ? 1 : 0), 0)
  const studyAgain = terms.reduce((count, term) => count + (statuses[term.id] === 'study-again' ? 1 : 0), 0)
  const remaining = total - mastered
  const percentage = total === 0 ? 0 : Math.round((mastered / total) * 100)

  return { total, mastered, remaining, studyAgain, percentage }
}
