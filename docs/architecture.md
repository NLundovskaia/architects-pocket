# Architecture overview

> Portfolio edition: this copy uses five independently authored demonstration datasets containing 20 concepts in total. The architecture and runtime flow below are unchanged; references to the original 268 source-derived concepts and their PDFs describe the separate source project, not the datasets included here.

## Current architecture

Architect's Pocket is a client-side modular monolith: one static application whose JavaScript modules run together in the browser. It uses HTML5, CSS3, modern JavaScript ES modules, JSDoc, JSON, native DOM APIs, and LocalStorage. There are no external packages, framework runtime, backend, or external data services.

```mermaid
flowchart TB
  subgraph Browser[Single browser application]
    HTML[HTML shell]
    UI[DOM renderer and event handlers]
    Store[Application State Manager]
    Logic[Feature and progress selectors]
    Loader[Glossary data service]
    Data[Five course module JSON files]
    Personal[Personal glossary service]
    Storage[Storage adapter]
    Local[(LocalStorage)]
    HTML --> UI
    UI -->|user action| Store
    Store -->|notify subscribers| UI
    Store --> Logic
    Logic --> UI
    Loader -->|fetch and validate| Data
    Loader --> Store
    Personal -->|validate/load/save separate envelope| Local
    Store --> Storage
    Storage --> Local
  end
```

## Folder responsibilities

- `src/app/` loads course data, validates/loads personal glossary data, restores progress/session against the combined term set, then wires state, storage, and UI together.
- `src/state/` owns the single state snapshot, controlled actions, and subscriptions.
- `src/ui/` renders DOM from state and turns browser events into state actions. It does not own persistent storage.
- `src/features/` contains focused use-case calculations such as derived progress.
- `src/services/` isolates browser storage access and handles its failures.
- `src/services/glossary-data.js` fetches five relative module JSON files and calls the structural validator before returning data.
- `src/services/personal-glossary.js` validates personal records against built-in identities, allocates opaque IDs, and reads/writes only the personal namespace.
- `src/data/` contains five versioned, independently authored demonstration modules (20 concepts total) and a separate invented demonstration dataset. Normal application startup uses the validated module JSON; the separate demo glossary remains isolated for tests/development. The original course glossary PDFs and 268 source-derived concepts are not included in this portfolio copy.
- `src/types/` contains JSDoc data contracts for editor checking, not compiled TypeScript.
- `src/styles/` contains responsive CSS.
- `scripts/` contains the Node-only local static server. It is not a backend API.
- `tests/` uses Node's built-in test runner and assertions.

## State and event flow

The State Manager follows a small Observer Pattern: the UI subscribes to state changes and is notified after a controlled action publishes a new immutable snapshot. The direction is one-way: **user action → state update → notification → rendering**. The store is the single source of truth for the current view, selected module, active card, transient `cardFlipped` orientation, filters, learning-status map, and in-memory authoring drafts. Home is the default view; starting or continuing study switches to Study. Browser history uses `#home`, `#study?module=…`, `#new-module`, and `#new-concept?module=…` entries; encoded module IDs are validated against the store when restoring routes. Legacy `#study` remains supported. `popstate` restores the corresponding view without reloading. Drafts are not persisted; returning from the concept form preserves study filters and search, while successfully creating a concept clears filters and selects the new card. The flip is not persisted and is reset when navigation or filtering selects a different card.

The flashcard renderer places a term-only front and definition-only reverse face in a CSS 3D container. A click/tap or Enter/Space activation dispatches the same flip action; CSS animates orientation, while ARIA and `inert` expose only the active face. Reduced-motion preferences disable the flip transition. Flipping only changes transient UI state; it does not call storage or alter learning status.

Progress totals, remaining cards, and percentage are derived from the combined built-in and personal card IDs and the course learning-status map. Personal modules/concepts are validated, persisted to their own versioned envelope before becoming visible, and then published through the same State Manager. A failed write does not mutate live collections. Personal data corruption is preserved and authoring becomes read-only rather than overwriting unknown bytes. Switching modules preserves every module's status. The dashboard's Continue learning action resumes a validated `{moduleId, termId}` position. Search remembers the pre-search card in transient memory only; clearing the query returns to it if still compatible. Search text and flip orientation are never persisted.

Learning statuses use `architects-pocket:learning-progress:v1`. The last study position uses the separate `architects-pocket:study-session:v1` record containing only `schemaVersion`, `moduleId`, and `termId`. Personal content uses `architects-pocket:user-glossary:v1`; it is not embedded in course JSON or progress records. The storage adapter validates references against the loaded modules and terms. Demo status stays isolated on `architects-pocket:demo-progress:v1`. Storage errors are displayed instead of being described as successful saves.

The renderer creates the application shell once and patches the existing card face, status controls, and progress fields. This keeps interactive DOM nodes alive during flips, status changes, and navigation, preserving browser animation and keyboard focus without a virtual-DOM framework. The two flashcard faces share a CSS grid cell; their content determines the card height so long definitions can expand without clipping.

## Course loading and demo isolation

`src/app/main.js` shows loading feedback, then calls `loadCourseGlossary()`. That service fetches all module JSON using URLs resolved from the service module URL, so repository-subpath hosting does not depend on root-relative paths. It validates datasets together for schema, provenance, references, and globally unique IDs. Personal content is then read and validated against course module/term identities. Only validated data reaches the State Manager. Network/HTTP/JSON failures show an explicit error and Retry when recoverable; invalid data does not silently fall back to the demo. A valid zero-term dataset has a separate empty state.

The Home dashboard shows overall progress, a validated Continue learning position when one exists, and module cards generated from validated built-in and personal metadata. A separate Study all concepts action starts at the beginning of All concepts. The Study view has Back to modules navigation, module selector, search, flashcard, and progress. Topic filtering is intentionally not exposed while `topicIds` are empty and no taxonomy is approved. `src/data/demo-glossary.js` remains invented sample data with `demo:` IDs and `demo-only` provenance; the normal application entry does not import it. Demo tests use `architects-pocket:demo-progress:v1`; personal content uses the separate `architects-pocket:user-glossary:v1` key.

The five demonstration JSON files contain four independently authored concepts each and use portfolio-demo provenance. The Personal Learning Library supports manually authoring modules and concepts on dedicated New Module and New Concept pages. Its versioned data is kept separately from built-in demonstration data and progress; persistence validates data and writes before publishing collection changes, and reports read/write failures rather than claiming unsaved changes were stored. Original course-derived content is not included in this copy; its publication rights have not been established.

## Glossary contract

The JSDoc contract in `src/types/glossary.js` preserves the previous data semantics: versioned dataset envelope; stable term and module IDs; exact term/definition; topic IDs; source document and optional page/section. Repeated terms remain source-specific records. Differing definitions are preserved and reported during future import validation. IDs must not depend on array position alone.

## Local static server

`scripts/dev-server.mjs` uses Node's built-in HTTP and filesystem modules, binds to `127.0.0.1`, and serves only `index.html` plus approved static files under `src/` and `public/`. PDFs, documentation, tests, and package files are not served. The application uses relative resource paths so its root can be a repository subpath on a static host.

## Persistence and future PWA work

Built-in glossary JSON is fetched read-only. User-authored glossary and learner progress have separate versioned storage keys; demo progress has a third isolated key. LocalStorage is per browser profile, can be unavailable or cleared, and is not cross-device sync. JSON import/export and progress backup remain future work. A manifest and service worker/Cache API are also later work; service-worker cache updates must never clear progress.

## Repository and verification baseline

At this documentation update, the complete native Node.js test suite has 91 passing tests. The local Git repository is initialized on `main` with initial commit `de5702d`; no remote is configured, and no deployment or GitHub publication has taken place. These repository facts describe the current local baseline, not a release or publication approval.
