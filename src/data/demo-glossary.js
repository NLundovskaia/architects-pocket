/**
 * Temporary interface demonstration data only. These examples are invented for the demo,
 * are not part of the course glossary, and must never be merged into module JSON files.
 * @type {import('../types/glossary.js').GlossaryDataset}
 */
export const demoGlossary = {
  schemaVersion: 1,
  modules: [
    {
      id: 'demo-module',
      title: 'Interface demonstration',
      sourceDocument: 'demo-only',
    },
  ],
  terms: [
    {
      id: 'demo:separation-of-concerns',
      moduleId: 'demo-module',
      term: 'Separation of concerns',
      definition: 'A design approach that keeps distinct responsibilities in clearly defined parts of a system.',
      topicIds: ['demo:design-principles'],
      source: { document: 'demo-only' },
    },
    {
      id: 'demo:single-source-of-truth',
      moduleId: 'demo-module',
      term: 'Single source of truth',
      definition: 'A principle in which one authoritative place owns a particular piece of application state.',
      topicIds: ['demo:state-management'],
      source: { document: 'demo-only' },
    },
    {
      id: 'demo:observer-pattern',
      moduleId: 'demo-module',
      term: 'Observer pattern',
      definition: 'A pattern where subscribers are notified when the state they observe changes.',
      topicIds: ['demo:state-management'],
      source: { document: 'demo-only' },
    },
  ],
}
