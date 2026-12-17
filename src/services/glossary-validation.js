/** Validate datasets, optionally allowing personal terms to reference built-in modules. */
export function validateGlossaryDatasets(datasets, { knownModules = [], knownTermIds = [], allowUserCreatedProvenance = false } = {}) {
  const errors = []
  const seenModuleIds = new Set()
  const seenTermIds = new Map()
  const allTerms = []
  for (const module of knownModules) {
    if (isObject(module) && nonEmptyString(module.id)) seenModuleIds.add(module.id)
  }
  for (const termId of knownTermIds) {
    if (nonEmptyString(termId)) seenTermIds.set(termId, 'an existing built-in dataset')
  }

  if (!Array.isArray(datasets)) {
    return { valid: false, errors: ['Datasets must be an array.'], termCount: 0 }
  }

  datasets.forEach((dataset, datasetIndex) => {
    const datasetLabel = `dataset[${datasetIndex}]`
    if (!isObject(dataset)) {
      errors.push(`${datasetLabel} must be an object.`)
      return
    }
    if (dataset.schemaVersion !== 1) errors.push(`${datasetLabel}.schemaVersion must equal 1.`)
    if (!Array.isArray(dataset.modules)) errors.push(`${datasetLabel}.modules must be an array.`)
    if (!Array.isArray(dataset.terms)) errors.push(`${datasetLabel}.terms must be an array.`)
    if (!Array.isArray(dataset.modules) || !Array.isArray(dataset.terms)) return

    const localModules = new Set()
    dataset.modules.forEach((module, moduleIndex) => {
      const label = `${datasetLabel}.modules[${moduleIndex}]`
      if (!isObject(module)) {
        errors.push(`${label} must be an object.`)
        return
      }
      if (!nonEmptyString(module.id)) errors.push(`${label}.id must be a non-empty string.`)
      if (!nonEmptyString(module.title)) errors.push(`${label}.title must be a non-empty string.`)
      if (!nonEmptyString(module.sourceDocument)) errors.push(`${label}.sourceDocument must be a non-empty string.`)
      if (module.id && localModules.has(module.id)) errors.push(`${label}.id duplicates a module in this dataset.`)
      if (module.id && seenModuleIds.has(module.id)) errors.push(`${label}.id duplicates a module in another dataset.`)
      if (nonEmptyString(module.id)) {
        localModules.add(module.id)
        seenModuleIds.add(module.id)
      }
    })

    dataset.terms.forEach((term, termIndex) => {
      const label = `${datasetLabel}.terms[${termIndex}]`
      if (!isObject(term)) {
        errors.push(`${label} must be an object.`)
        return
      }
      if (!nonEmptyString(term.id)) errors.push(`${label}.id must be a non-empty string.`)
      if (!nonEmptyString(term.moduleId)) errors.push(`${label}.moduleId must be a non-empty string.`)
      if (!nonEmptyString(term.term)) errors.push(`${label}.term must be a non-empty string.`)
      if (!nonEmptyString(term.definition)) errors.push(`${label}.definition must be a non-empty string.`)
      if (!Array.isArray(term.topicIds) || term.topicIds.some((topicId) => !nonEmptyString(topicId))) {
        errors.push(`${label}.topicIds must be an array of non-empty strings.`)
      }
      if (!isObject(term.source) || !nonEmptyString(term.source.document)) {
        errors.push(`${label}.source.document must be a non-empty string.`)
      } else {
        if (term.source.page !== undefined && (!Number.isInteger(term.source.page) || term.source.page < 1)) {
          errors.push(`${label}.source.page must be a positive one-based integer when provided.`)
        }
        if (term.source.section !== undefined && !nonEmptyString(term.source.section)) {
          errors.push(`${label}.source.section must be a non-empty string when provided.`)
        }
      }

      const module = dataset.modules.find((entry) => isObject(entry) && entry.id === term.moduleId)
        ?? knownModules.find((entry) => isObject(entry) && entry.id === term.moduleId)
      if (!module) errors.push(`${label}.moduleId does not reference a module in its dataset.`)
      else if (isObject(term.source) && term.source.document !== module.sourceDocument
        && !(allowUserCreatedProvenance && term.source.document === 'user-created')) {
        errors.push(`${label}.source.document does not match its module sourceDocument.`)
      }
      if (nonEmptyString(term.id) && seenTermIds.has(term.id)) {
        errors.push(`${label}.id duplicates term ID at ${seenTermIds.get(term.id)}.`)
      } else if (nonEmptyString(term.id)) {
        seenTermIds.set(term.id, label)
      }
      allTerms.push(term)
    })
  })

  return { valid: errors.length === 0, errors, termCount: allTerms.length, terms: allTerms }
}

/** Report exact-name duplicates and cautious punctuation/case variants; never merge records. */
export function analyzeGlossaryDuplicates(terms) {
  const byExactName = new Map()
  const byVariantKey = new Map()

  for (const term of terms) {
    const exactKey = normalizeName(term.term)
    const variantKey = normalizeVariant(term.term)
    if (!byExactName.has(exactKey)) byExactName.set(exactKey, [])
    byExactName.get(exactKey).push(term)
    if (!byVariantKey.has(variantKey)) byVariantKey.set(variantKey, new Map())
    const variants = byVariantKey.get(variantKey)
    if (!variants.has(exactKey)) variants.set(exactKey, [])
    variants.get(exactKey).push(term)
  }

  const duplicateGroups = [...byExactName.entries()]
    .filter(([, entries]) => entries.length > 1)
    .map(([normalizedTerm, entries]) => ({
      normalizedTerm,
      terms: entries.map(toReference),
      definitionsDiffer: new Set(entries.map((entry) => normalizeDefinition(entry.definition))).size > 1,
    }))

  const potentialVariants = [...byVariantKey.values()]
    .filter((variants) => variants.size > 1)
    .flatMap((variants) => {
      const entries = [...variants.values()].flat()
      return [{
        terms: entries.map(toReference),
        reason: 'Term spellings differ only by case, whitespace, or punctuation; review before treating them as equivalent.',
      }]
    })

  return { duplicateGroups, potentialVariants }
}

function toReference(term) {
  return { id: term.id, term: term.term, moduleId: term.moduleId, source: term.source }
}

function normalizeName(value) {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase()
}

function normalizeVariant(value) {
  return normalizeName(value).replace(/[\p{P}\p{S}\s]/gu, '')
}

function normalizeDefinition(value) {
  return value.trim().replace(/\s+/g, ' ')
}

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
