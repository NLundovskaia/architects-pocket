/**
 * @typedef {object} GlossarySource
 * @property {string} document Local source PDF filename, `user-created`, or `demo-only` for isolated examples.
 * @property {number} [page] One-based PDF page, when verified.
 * @property {string} [section] Printed page label or section heading.
 *
 * @typedef {object} GlossaryTerm
 * @property {string} id Stable ID including module and source occurrence.
 * @property {string} moduleId ID of the module containing this source entry.
 * @property {string} term Exact term spelling from the source.
 * @property {string} definition Exact English definition from the source.
 * @property {string[]} topicIds Optional topic IDs for cross-module filtering.
 * @property {GlossarySource} source Source document and optional page/section.
 *
 * @typedef {object} GlossaryModule
 * @property {string} id Stable module identifier.
 * @property {string} title Display title.
 * @property {string} sourceDocument Source PDF filename or `user-created` for a personal module.
 * @property {string} [verifiedOn] ISO date when entries were checked against the source.
 *
 * @typedef {object} GlossaryDataset
 * @property {1} schemaVersion Dataset schema version.
 * @property {GlossaryModule[]} modules Modules contained in the dataset.
 * @property {GlossaryTerm[]} terms Source-specific glossary entries.
 *
 * @typedef {'mastered'|'study-again'} LearningStatus
 * @typedef {{ termId: string, status: LearningStatus, updatedAt: string }} TermProgress
 * @typedef {{ schemaVersion: 1, updatedAt: string, terms: TermProgress[] }} LearningProgress
 * @typedef {object} UserGlossary
 * @property {1} schemaVersion User glossary schema version.
 * @property {GlossaryModule[]} modules User-created modules only.
 * @property {GlossaryTerm[]} terms User-created concepts; these may reference built-in or personal modules.
 */
export {}
