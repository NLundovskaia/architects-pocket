import { validateGlossaryDatasets } from './glossary-validation.js'

const moduleUrls = [
  new URL('../data/module-01.json', import.meta.url),
  new URL('../data/module-02.json', import.meta.url),
  new URL('../data/module-03.json', import.meta.url),
  new URL('../data/module-04.json', import.meta.url),
  new URL('../data/module-05.json', import.meta.url),
]

/**
 * Fetch and validate the built-in course glossary. URLs are relative to this module so
 * the app can be hosted at a repository subpath without a domain-root assumption.
 * @param {{ fetchImpl?: typeof fetch, urls?: URL[] }} [options]
 * @returns {Promise<{ok:true, modules: import('../types/glossary.js').GlossaryModule[], terms: import('../types/glossary.js').GlossaryTerm[]} | {ok:false, error:{code:string, message:string, details?:string[]}} >}
 */
export async function loadCourseGlossary({ fetchImpl = globalThis.fetch, urls = moduleUrls } = {}) {
  if (typeof fetchImpl !== 'function') {
    return { ok: false, error: { code: 'fetch-unavailable', message: 'This browser cannot load local glossary files.' } }
  }

  let responses
  try {
    responses = await Promise.all(urls.map((url) => fetchImpl(url)))
  } catch (error) {
    return {
      ok: false,
      error: {
        code: 'network-error',
        message: 'The course glossary could not be loaded. Check the local app connection and retry.',
        details: [error instanceof Error ? error.message : String(error)],
      },
    }
  }

  const failedResponse = responses.find((response) => !response.ok)
  if (failedResponse) {
    return {
      ok: false,
      error: {
        code: 'http-error',
        message: 'One or more course glossary files could not be loaded. Retry the request.',
        details: [`HTTP ${failedResponse.status} for ${failedResponse.url || 'a glossary file'}`],
      },
    }
  }

  let datasets
  try {
    datasets = await Promise.all(responses.map((response) => response.json()))
  } catch (error) {
    return {
      ok: false,
      error: {
        code: 'invalid-json',
        message: 'A course glossary file is not valid JSON.',
        details: [error instanceof Error ? error.message : String(error)],
      },
    }
  }

  const validation = validateGlossaryDatasets(datasets)
  if (!validation.valid) {
    return {
      ok: false,
      error: {
        code: 'invalid-glossary',
        message: 'The course glossary failed validation and cannot be opened safely.',
        details: validation.errors,
      },
    }
  }

  const modules = datasets.flatMap((dataset) => dataset.modules)
  const terms = datasets.flatMap((dataset) => dataset.terms)
  if (terms.some((term) => !modules.some((module) => module.id === term.moduleId))) {
    return {
      ok: false,
      error: { code: 'invalid-glossary', message: 'A glossary term refers to an unknown module.' },
    }
  }

  return { ok: true, modules, terms }
}
