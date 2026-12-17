# Deployment and PWA plan

## Current state

The app is a dependency-free set of static files. `scripts/dev-server.mjs` serves the application on loopback for local work. No package install, build bundle, deployment, or publication is required for local execution. Manifest, icons, service worker, and offline verification remain future work.

## Local development

Run `node scripts/dev-server.mjs` (or `npm run dev`) and open `http://127.0.0.1:4173/`. Run `node --test` (or `npm test`) for automated tests. The server serves only `index.html`, `src/`, and `public/`; it does not expose PDFs or documentation. It is not a backend API.

## Future GitHub Pages hosting

GitHub Pages is a candidate target but deployment is not approved or performed. The document and module script use relative URLs, and the glossary service resolves module JSON relative to its own module URL, so resources can resolve under a repository path (for example `/repository-name/`) rather than requiring the domain root. Before deployment, verify base paths for manifest icons and service-worker scope, confirm rights/access requirements for any bundled course definitions, and obtain explicit publication approval. PWA install and service workers require HTTPS when hosted.

## PWA checklist (future work)

- Add a web app manifest with app identity, display mode, theme, and original icon assets.
- Register a service worker with a carefully scoped cache and update strategy.
- Verify app shell/static resources can be used after the first successful load and do not cache private PDF/source files.
- Ensure service-worker updates never clear LocalStorage progress.
- Test installation, offline reload, update behavior, and repository-subpath scope in desktop and mobile browsers.
- Keep progress local; use later JSON export/import for user-controlled backup and device transfer.
