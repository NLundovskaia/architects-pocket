# Technology stack

## Approved stack

| Technology | Purpose | Current use |
| --- | --- | --- |
| HTML5 | Semantic document structure | Implemented in `index.html` |
| CSS3 | Responsive, accessible presentation | Implemented in `src/styles/global.css` |
| Vanilla JavaScript ES modules | Browser application logic and module boundaries | Implemented in `src/` |
| JSDoc | Data contracts and editor hints | Contracts are in `src/types/glossary.js`; more annotations are used at module interfaces |
| VS Code JavaScript language service | Built-in JavaScript diagnostics and type checking | Configured by `jsconfig.json` for `src/**/*.js` |
| JSON | Glossary datasets/import-export | Five versioned built-in module files contain 268 page-attributed entries; relative runtime loading and validation are implemented. Arbitrary JSON import/export is not implemented |
| LocalStorage | Local learning state | Versioned course progress, study-session, and manually authored Personal Learning Library data are implemented under separate keys; demo status remains separate. Validation, corrupt-data preservation, failed-write reporting, and write-before-publish safeguards are implemented |
| Web App Manifest | Install metadata | Planned; not yet added |
| Service Worker + Cache API | Offline app shell and static assets | Planned; not yet added |
| Native Node.js HTTP modules | Loopback-only local static server | Implemented in `scripts/dev-server.mjs` |
| Node.js `node:test` and `node:assert` | Dependency-free automated tests | Implemented under `tests/` |
| Git | Local version control | Initialized on `main`; initial commit is `de5702d`; no remote is configured |
| GitHub Pages | Candidate future static host | Planned only; no deployment or GitHub publication has occurred. Course-derived content rights remain unestablished |

## Explicitly not used

React, TypeScript compilation, Vite, bundlers, UI libraries, CDNs, state-management packages, backend services, databases, and third-party runtime/development packages. No Node type declaration package is installed. `jsconfig.json` checks browser-side source; Node server/tests are validated by Node syntax checks and execution instead.

## Runtime requirements

A modern browser with ES module support and a modern Node.js release for the local server and tests. The application has no dependency-install step. npm scripts are conveniences that call native Node commands; `npm install` is neither needed nor part of setup.

The full native test suite has 91 passing tests at the current project baseline. The five original course glossary PDFs are local source materials and are excluded from Git; the runtime JSON contains derived definitions, for which redistribution rights have not been established.
