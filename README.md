# Architect's Pocket

Architect's Pocket is a local-first architecture terminology study application. It demonstrates practical experience across Solution Design, Requirements Engineering, Architecture Design and the Software Development Lifecycle, with a small browser application built without a framework or third-party runtime packages.

The project provides an interactive flashcard experience for architecture concepts, a Personal Learning Library, browser-local progress tracking and a modular implementation that separates state, rendering, data and persistence concerns.

## Project overview

The application helps learners study architecture terminology by module or across all concepts. It supports searching, card navigation and learning statuses, and it derives overall and module-level progress from authoritative status records.

The implementation is deliberately proportionate: it uses semantic HTML, CSS, vanilla JavaScript ES modules, JSDoc and browser APIs rather than introducing a framework or build tool. The same project structure is also suitable for static hosting in the future, but no public deployment is currently configured.

## Key features

- Five built-in demonstration modules containing 20 independently authored architecture concepts.
- Flashcard review with click/touch and keyboard interaction.
- Search, module selection and Continue learning support.
- Mastered and Study Again learning statuses.
- Derived overall and selected-module progress counters.
- Personal Learning Library with dedicated New Module and New Concept views.
- Separate browser-local storage for course progress, study position and personal glossary content.
- Storage validation and conflict/failure notices that preserve saved data.
- Explicit loading, empty, invalid-data and network-error states.
- Browser history and route restoration for Home, Study and authoring views.
- Responsive layout and reduced-motion support.

## Solution architecture

Architect's Pocket is a client-side modular monolith:

```mermaid
flowchart TB
  Shell[HTML and CSS] --> UI[DOM rendering and events]
  UI -->|user actions| State[Application State Manager]
  State -->|subscription notifications| UI
  State --> Progress[Progress selectors]
  State --> Storage[Storage adapter]
  Loader[Glossary loader] -->|validated JSON| State
  Course[Five course JSON modules] --> Loader
  Personal[Personal glossary service] --> Storage
  Storage --> Local[(Versioned LocalStorage keys)]
  Progress --> UI
```

The application follows a one-way action, state, notification and render flow:

1. A user action is delegated to the State Manager.
2. The State Manager publishes an immutable state snapshot.
3. Subscribers render the updated UI without a framework virtual DOM.
4. Persistence is handled through focused storage adapters.
5. Progress, remaining concepts and percentages are derived from status records rather than stored counters.

The UI, application state, feature calculations and persistence logic are isolated in separate modules. Course JSON remains read-only at runtime. Personal content is validated and persisted in a separate versioned envelope before it is published to the live application state.

## Architecture decisions

Key accepted decisions are recorded in the project documentation:

- [ADR-006: Transition to a zero-dependency modular PWA](docs/adr/ADR-006-transition-from-framework-based-pwa-to-zero-dependency-modular-pwa.md) — replaces the initial React/TypeScript/Vite approach after package-registry availability could not be established.
- [ADR-007: Separate Local Storage for the Personal Learning Library](docs/adr/ADR-007-personal-learning-library-storage.md) — keeps personal modules and concepts isolated from built-in course data and progress.
- [Architecture overview](docs/architecture.md) — documents module responsibilities and the state and event flow.
- [Architecture decisions](docs/decisions.md) — summarizes local-first, source-preservation and dependency decisions.

The zero-dependency decision avoids external runtime packages and removes package installation from local setup and testing. Trade-offs include explicit DOM lifecycle code and JSDoc-based editor checking instead of a compiled TypeScript toolchain.

## Technology stack

- HTML5 and CSS3
- Vanilla JavaScript ES modules
- JSDoc data contracts
- Browser DOM, Fetch and History APIs
- Browser LocalStorage
- Versioned JSON glossary data
- Native Node.js HTTP modules for local static serving
- Node.js `node:test` and `node:assert`
- VS Code built-in JavaScript diagnostics
- Git

No runtime or development dependency packages are required.

## Data and persistence

The included demonstration data is loaded from relative JSON URLs and validated for schema, demonstration provenance, module references and globally unique IDs. It is independently authored for this portfolio edition and is not copied from the original project's course glossary.

Versioned LocalStorage namespaces keep data domains separate:

- `architects-pocket:learning-progress:v1` — course and personal learning statuses.
- `architects-pocket:study-session:v1` — the latest validated module and concept position.
- `architects-pocket:user-glossary:v1` — Personal Learning Library modules and concepts.
- `architects-pocket:demo-progress:v1` — isolated invented demonstration progress.

The storage adapter handles unavailable, malformed and conflicting saved data without presenting failed writes as successful persistence. Personal authoring becomes read-only if corrupt personal content is detected. Persistence uses snapshot checks against raw stored bytes; these checks are safeguards rather than an atomic compare-and-swap mechanism.

## Testing strategy

The project uses dependency-free native Node.js tests to verify:

- Demonstration glossary loading, JSON/HTTP/network failures and structural validation.
- All five included demonstration datasets and provenance constraints.
- Module navigation, search restoration and browser-history behavior.
- State transitions, flashcard orientation and derived progress.
- Personal module/concept validation and write-before-publish behavior.
- LocalStorage corruption, stale tabs and write failures.
- Static-server allowlisting and restricted file access.
- Responsive and accessibility-oriented rendering behavior represented by automated DOM tests.

**Verified baseline:** 91 tests pass with 0 failures. All 27 JavaScript/MJS source and test files pass Node syntax checking. Each of the five included demonstration modules contains four concepts, totaling 20 independently authored concepts.

Run verification locally:

```powershell
node --test
npm run check
```

The `npm` command only invokes the native scripts; the project does not require an npm dependency installation.

## AI-assisted development

VS Code and GitHub Copilot were used as assisted implementation tools within a documented SDLC and engineering workflow. The project also maintains repository instructions and architecture documentation to keep generated changes aligned with the existing stack, state flow and privacy constraints.

Automated assistance was paired with human review, native test execution, syntax checks and browser-oriented validation. Copilot was not treated as an authoritative source of requirements or code. Architectural decisions, acceptance boundaries and content-rights decisions remain explicitly documented and owner-controlled.

## Repository structure

```text
index.html                 Application shell
src/
  app/                     Application initialization and wiring
  components/              Component-oriented shared UI areas
  features/                Progress and derived feature logic
  hooks/                   Browser or state hooks
  services/                Data loading, validation and persistence
  state/                   Central application State Manager
  styles/                  Responsive application styles
  types/                   JSDoc glossary contracts
  ui/                      Rendering and delegated events
  data/                    Five demonstration JSON modules and demo data
scripts/
  dev-server.mjs           Loopback-only native static server
tests/                     Dependency-free Node test suite
docs/                      Architecture, requirements, ADRs, UX and deployment notes
public/                    Reserved location for future static/PWA assets
```

The five demonstration JSON modules required by the runtime are included. Original source PDFs and the original project's 268 course-derived glossary definitions are not included. The demonstration concepts are independently authored examples and do not claim to reproduce the original learning content.

## Local installation and startup

### Requirements

- A modern browser with ES module support.
- A modern Node.js release with `node:test` support.
- No external glossary files are required; the portfolio edition includes demonstration datasets.

No package installation is required.

### Start the application

```powershell
node scripts/dev-server.mjs
```

Then open:

```text
http://127.0.0.1:4173/
```

The equivalent npm script is:

```powershell
npm run dev
```

`npm run dev` invokes only the native Node server. The server binds to `127.0.0.1` and allowlists `index.html`, `src/` and `public/`; it does not serve PDFs, documentation, tests or package metadata.

### Run tests and syntax checks

```powershell
node --test
npm run check
```

## Current limitations

- Arbitrary Personal Learning Library JSON import/export is not implemented.
- Progress export, reset and cross-device backup are not implemented.
- PWA manifest, application icons, service-worker caching and offline installation are not implemented.
- The app is scoped to one browser profile/origin and does not synchronize data between devices.
- No backend, account system, analytics, remote database or external API is included.
- GitHub Actions and CI/CD automation are not implemented.
- No live demo or public deployment is implemented.
- The original project's 268 course-derived concepts and source PDFs are not included in this portfolio edition.
- This demonstration edition does not provide the original course material or its source-page learning content.

## Roadmap

Near-term work should preserve the existing architecture and address portfolio/release readiness:

1. Keep this release on independent demonstration content unless publication rights for any future course-derived content are confirmed.
2. Add glossary and progress import/export with complete validation and privacy-preserving behavior.
3. Add confirmed progress reset and recovery/documentation workflows.
4. Complete PWA manifest, service worker, offline and installation verification.
5. Add real-browser visual, accessibility and responsive test evidence.
6. Establish a rights-cleared static deployment and verify repository-subpath hosting.
7. Add a documented CI workflow only after project and source-content release decisions are complete.

## Learning content and source attribution

This portfolio edition contains five JSON modules of independently authored demonstration content. It does not contain the five source PDFs or any of the original project's 268 IBM-derived course definitions. The included examples are not represented as course material and carry demonstration-only provenance.

The original course content remains outside this release. No claim is made that IBM-derived material has been cleared for redistribution; excluding the PDFs alone would not resolve rights in extracted definitions. The small `demo-glossary.js` dataset is also invented demonstration content used for development and tests.

## Portfolio context

This repository demonstrates an iterative requirements-to-delivery workflow rather than only a finished UI:

- Requirements and quality attributes are documented before implementation.
- Architecture decisions and trade-offs are recorded in ADRs.
- State, persistence and glossary rules are separated and tested.
- Source provenance and duplicate definitions are handled explicitly.
- Progress, corrupt-storage and stale-write risks are handled in a verifiable manner.
- The portfolio copy uses a separate, independently authored demonstration dataset while retaining the application behavior and architecture.

No GitHub remote, deployment or public release is currently configured.
