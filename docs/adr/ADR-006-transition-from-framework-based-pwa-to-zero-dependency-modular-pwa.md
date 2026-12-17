# ADR-006: Transition from Framework-Based PWA to Zero-Dependency Modular PWA

- **Status:** Accepted
- **Date:** 2026-11-27
- **Decision owners:** Project owner

## Context

Architect's Pocket is a local-first architecture terminology learning PWA. The initial scaffold selected React, TypeScript, and Vite. Its current application needs an interactive UI, structured glossary JSON, LocalStorage, accessible responsive styling, and later manifest/service-worker capabilities. The existing product requirements remain in force; this decision changes implementation technology only.

## Infrastructure constraints

- The environment has Node.js, npm, and Git, but outbound DNS-to-TCP diagnostics showed a timeout to the public npm registry on TCP 443.
- There is no usable dependency cache or installed project dependency tree.
- Corporate registry/proxy access has not been confirmed. Corporate controls must not be bypassed.
- The application must remain deployable as static files, local-first, private, and independent of a backend.

## Previous architecture

A React 19 + TypeScript 5.8 + Vite 7 client-side application, with Vite as local server/build system and npm packages required for development. It had not been installed or built. The earlier framework choice remains recorded in `docs/decisions.md` as superseded, not erased.

## Considered alternatives

1. **Keep React/Vite and resolve registry access.** Familiar component model and type compilation, but depends on restoring an approved registry route and external packages.
2. **Use a corporate registry or approved cache.** Could retain the framework stack, but the approved endpoint/cache is not currently identified and still adds package/tooling dependencies.
3. **Use a zero-dependency modular browser application.** HTML, CSS, ES modules, JSDoc, browser APIs, native Node development/test modules, and static JSON; no package installation required.
4. **Use another framework or bundler.** Rejected because it retains the same package/network constraint and adds migration/tooling cost without a demonstrated requirement.

## Decision criteria

- Preserve all functional and non-functional product requirements.
- Work in the existing constrained environment without fetching packages.
- Keep source materials, imported glossary, and progress local.
- Stay portable as a single static app suitable for future repository-subpath hosting.
- Keep architecture understandable, maintainable, testable, and proportionate to a personal learning tool.

## Selected solution

Adopt a zero-dependency modular PWA architecture: semantic HTML5, CSS3, modern vanilla JavaScript ES modules, JSDoc contracts, VS Code built-in JavaScript checking, JSON glossary data, LocalStorage, Web App Manifest, Service Worker/Cache API, native Node.js HTTP server for local development, `node:test` for tests, Git, and future GitHub Pages static deployment.

Use a client-side modular monolith and layered separation. A small Observer-pattern state manager owns a single state snapshot and notifies UI subscribers. UI actions update state, subscribers render from state, and an injected storage adapter persists progress. Counters/percentages are derived from authoritative per-term statuses. Temporary demo data and its progress use explicit demo IDs and a separate storage namespace. The native dev server binds to loopback and serves only application files.

## Rationale

This directly addresses the verified package-registry constraint while retaining the browser capabilities the product needs. It avoids substituting one framework/package ecosystem for another and keeps the app deployable as static assets. It is not a workaround for corporate controls; it removes the app's dependency on package installation for the agreed stack.

## Benefits

- No external runtime or development dependencies and no npm registry required to run tests or the development server.
- Lower setup complexity and a smaller supply-chain surface.
- Native browser behavior and ES module boundaries remain visible and teachable.
- Static hosting and repository-subpath paths remain straightforward.
- State, presentation, persistence, and glossary data stay separately testable.

## Trade-offs

- No JSX, React component lifecycle, or TypeScript compiler. UI updates and DOM lifecycle handling are explicit.
- JSDoc/VS Code checking is less comprehensive than a compiled TypeScript build and does not provide Node built-in type declarations unless separately available; no type package will be installed.
- Native implementation requires disciplined module boundaries and tests to prevent ad-hoc DOM/state coupling.
- No production bundler/minifier; optimize only if measurements justify additional tooling.

## Risks

- A handwritten state or rendering layer can grow into an unnecessary custom framework; keep actions, selectors, and subscriptions small.
- LocalStorage may be unavailable, quota-limited, or cleared. Surface save failures and retain explicit export/backup support in the later progress feature.
- Service-worker cache lifecycle and repository-subpath hosting need real-browser verification when PWA work begins.
- The original source definitions may have publication/licensing restrictions; local use does not imply permission to publish them.

## Consequences

- Remove React/Vite/TypeScript build configuration and replace it with native browser modules and Node scripts.
- Keep all product requirements and glossary data contracts semantically unchanged, represented through JSDoc and versioned JSON.
- Do not install packages, initialize Git, configure a remote, or publish during this migration.
- Preserve the prior decision as superseded and maintain an external local rollback backup.
- Build the minimal state-driven demo first; full glossary, import/export, install, offline, and study features remain later phases.

## Migration impact

Replace the React root and TSX entry with a semantic HTML shell and `src/app/main.js`; convert type contracts to JSDoc; add state, rendering, storage, and demo modules; use `jsconfig.json` for editor checking; replace Vite scripts with a loopback-only native Node server and `node:test`; update architecture/deployment docs and Copilot guidance. Preserve module JSON, source PDFs, provenance, source audit, and product requirements unchanged. Do not edit `docs/Architects-Pocket-SDLC.md`.

## Reconsider this decision if

- The organization provides an approved, reliable registry and the project has a demonstrated need for framework features or compiled TypeScript.
- Application complexity measurably exceeds what a small modular vanilla implementation can maintain safely.
- Accessibility, performance, or product requirements cannot be met with the chosen browser-native design.
- A future team establishes approved tooling, support, and maintenance capacity that changes the cost/benefit balance.

Any reconsideration requires a new ADR and must retain the local-first privacy and product-scope constraints.
