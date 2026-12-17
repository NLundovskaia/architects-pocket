# Requirements and phase tracking

## Product requirements

- Show each source term on a card front and its English definition on the reverse; support touch/click flipping, previous/next, keyboard navigation, and shuffling.
- Let a learner mark a term Mastered or Study Again.
- Group entries by module and optional topics; provide all-terms, search, and module/topic/status filters.
- Allow learners to create personal modules and concepts locally, with stable IDs, validation, duplicate handling, and persistence isolated from built-in course JSON.
- Provide a dedicated New Module page from Home and a module-specific New Concept page from Study; cancel returns to the originating scope, and a saved concept opens in that same module. Preserve drafts on errors and during in-session history navigation.
- Show total, mastered, remaining, and module progress. Persist locally across browser sessions; support confirmed reset and JSON progress export/import.
- Adapt to desktop, tablet, and mobile; support a manifest, installable PWA, and offline use after first load.
- Keep source materials, glossary, and learning progress on the user's device. Do not introduce a backend, account, analytics, or external data service.

## Quality requirements

- Preserve source terms and English definitions faithfully with traceable document and page/section provenance.
- Flag repeated terms and preserve differing source definitions separately.
- Validate imports, progress persistence, navigation, filtering, and search with automated tests.
- Verify responsive behavior, accessibility, browser console, built-in JavaScript diagnostics, automated tests, and local static-app behavior before calling the app complete. There is no compiled production build in the approved zero-dependency stack.
- Preserve progress across normal app updates and document known limitations.

## Current phase status

| Area | Status |
| --- | --- |
| Node.js, npm, Git availability | Checked; versions are listed in the phase report. |
| Local PDFs organized and ignored by Git | Done; PDFs are under `sources/`. |
| Zero-dependency modular JavaScript foundation | Implemented; native server, demo state flow, and node:test are verified. See ADR-006. |
| Data model and project documentation | JSDoc contracts, ADR-006, and glossary audit/duplicate reports are maintained. |
| PDF extraction and course dataset preparation | Five local source glossary PDFs correspond to five validated module datasets with 268 page-attributed concepts. Module 5 adds 100 entries checked against its two-page source; see `docs/source-audit.md` for extraction checks and remaining review limits. Publication rights for the derived course content have not been established. |
| Course glossary runtime integration | Implemented: relative JSON loading for five modules, validation before state creation, module selection, search, and separate overall/module progress. The learning-progress record covers built-in and personal concepts. |
| Home/Study learning dashboard | Implemented: default Home, metadata-driven module cards, Continue/Start actions, client-side history navigation, and validated study-session persistence. |
| Personal learning library | Implemented: create modules and concepts, persist to a separate versioned key, preserve course records, and keep authoring read-only when saved personal data is corrupt/unavailable. |
| User glossary JSON import/export, full progress management, PWA install/offline | Not implemented; manual authoring does not import arbitrary JSON. Demo content remains isolated and is not a fallback for course loading. |

## Current repository and verification baseline

The local Git repository is initialized on `main` at initial commit `de5702d`, with no configured remote. No GitHub publication or deployment has occurred. The current native Node.js test baseline is 91 passing tests. The Personal Learning Library, dedicated New Module and New Concept pages, and learning-progress persistence safeguards are implemented; arbitrary JSON import/export, progress export/reset, and PWA/offline deployment remain planned work.
