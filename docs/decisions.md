# Architecture decisions

Detailed migration decision: [ADR-006 — Transition from Framework-Based PWA to Zero-Dependency Modular PWA](adr/ADR-006-transition-from-framework-based-pwa-to-zero-dependency-modular-pwa.md).

Personal glossary persistence decision: [ADR-007 — Separate Local Storage for the Personal Learning Library](adr/ADR-007-personal-learning-library-storage.md).

## 1. Local-first, no backend

**Decision:** Keep the learning experience in the browser, with shipped JSON and LocalStorage for user progress/imports.

**Reason:** The requirements are personal study, offline-friendly use, and privacy; there is no demonstrated need for accounts or shared state.

**Trade-off:** LocalStorage is tied to one browser profile and is not a robust backup. Provide explicit JSON export/import for progress; do not imply data synchronizes between devices.

## 2. React + TypeScript + Vite (superseded)

**Previous decision:** Use a small Vite single-page React app with strict TypeScript settings and plain CSS.

**Reason at the time:** It matched the initial requested stack and kept initial setup simpler than a server-rendered framework.

**Outcome:** Superseded before dependencies were installed or a build was verified. The environment could not establish TCP connectivity to the public npm registry. The original decision is retained here for history; see accepted [ADR-006](adr/ADR-006-transition-from-framework-based-pwa-to-zero-dependency-modular-pwa.md) for the replacement decision.

## 6. Zero-dependency modular PWA (current)

**Decision:** Use HTML, CSS, vanilla ES modules, JSDoc, browser APIs, JSON, Node built-ins for local serving/tests, and future static hosting. Do not install external packages.

**Reason:** Eliminate registry dependency while preserving the agreed client-side scope and static deployment model.

**Trade-off:** Explicit DOM/state code replaces framework conveniences; JSDoc checking is not a TypeScript compiler. Keep modules small and behavior covered by tests. See [ADR-006](adr/ADR-006-transition-from-framework-based-pwa-to-zero-dependency-modular-pwa.md).

## 3. Preserve module-level source entries

**Decision:** Store an entry per source occurrence and retain module and source location; do not merge same-named terms across modules.

**Reason:** This makes conflicting definitions visible and allows learners to see the original provenance.

**Trade-off:** A repeated term can appear more than once in All Terms. Duplicate review should identify these entries rather than hide them.

## 4. PDF extraction must be verified before import

**Decision:** Do not create glossary entries from memory or unverified extraction. Preserve exact wording and verify every entry against its source page.

**Reason:** The glossary is learning material, so a plausible but altered definition would be misleading.

**Trade-off:** Local text extraction and page-local pairing checks were used to populate the module JSON. A human visual audit remains advisable before formal/public use; see `docs/glossary-review.md`. The JSON datasets do not automatically become the app's active data source.

## 5. Keep provided PDFs out of Git

**Decision:** Ignore `sources/*.pdf` while keeping a short README in the folder.

**Reason:** Source files should remain local and should not be committed accidentally.

**Trade-off:** A fresh checkout will not include the PDFs; they must be obtained and copied locally by the maintainer.
