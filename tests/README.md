# Tests

Run the dependency-free automated suite with `node --test` (or `npm test`; npm is only a script runner). Tests use Node's built-in `node:test` and `node:assert` modules.

Current coverage includes:

- Demonstration data loading, schema validation, five module counts, demo provenance, duplicate detection, and HTTP/JSON/network failure outcomes. The five included module datasets contain 20 independently authored concepts total.
- Personal glossary schema validation, separate-key storage, corruption preservation, duplicate decisions, stable IDs, and failure-safe State Manager updates.
- Personal module/concept authoring, progress inclusion, read-only storage handling, and write-before-publish behavior.
- Home as the default view; module/all study entry; return Home; Continue restoration; browser-forward restoration; and validation of stale sessions.
- Whole-card module navigation, accessible module-card descriptions, and clear-search action/focus delegation.
- Study-session storage format, corruption, missing records, invalid references, and write failures; course and demo keys remain isolated.
- Search result filtering, restoration of the pre-search card, module changes during search, and empty results.
- Overall/module progress, status persistence, repeated status actions, and filtering consistency.
- Flashcard flip state, navigation reset, keyboard/click event handling, storage errors, and empty datasets.
- Native static-server allowlisting.

Arbitrary glossary JSON import/export, progress export/reset, PWA installation, and offline behavior remain future work.
