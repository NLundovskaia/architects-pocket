# UI/UX design system and view behavior

## Visual system

The interface uses a restrained green palette: primary `#25483E`, secondary `#538574`, soft green `#E8EEE9`, light lime `#DDE9C9`, background `#F6F6F1`, white surfaces, ink `#1F2925`, and border `#D7DED8`. The muted slate text is slightly darkened to `#5F6B7D` so small text meets contrast on the application background. CSS custom properties in `src/styles/global.css` centralize colors, typography, spacing, radii, shadows, focus rings, and component states.

Typography is system sans-serif; no remote font, icon package, UI framework, or CDN is used. The small brand mark is inline SVG. Rounded surfaces, subtle shadows, visible keyboard focus, green progress, and soft status colors are used consistently.

## Home Dashboard

The Home view is the default screen. It introduces the study goal, shows dynamically calculated overall progress, and renders module cards from validated module metadata. Each whole module card is one native button and one keyboard tab stop; its accessible name includes the module title, count, mastered count, and percentage. A chevron signals navigation without adding another control. Continue learning appears only when a validated saved study position exists; otherwise a Start learning action is shown. Study all concepts is separate from selecting a single module.

New module beside the Learning modules heading opens a dedicated form; successful creation returns Home. New concept is available in Study for a selected module, and opens a dedicated form showing that module without a selector. Cancel or Back returns to the originating module; successful creation opens its new card. Forms use native labels, required fields, character limits, and live status feedback. Same-name concepts with different definitions require confirmation, while exact duplicates are rejected. Storage/validation failures and declined confirmation retain user input and are never presented as saved. Drafts survive in-session history navigation but not a reload. If the personal record is corrupt or unavailable, the form fields are disabled and the notice explains the read-only state.

## Study View

Study View provides Back to modules navigation, the selected scope as its main heading, a Study scope selector, search, flashcard, card navigation/status controls, overall progress, and selected-module progress. The selector calls the unfiltered choice All concepts, displays derived concept counts, and prefixes module titles with their module numbers. Search has a decorative icon and a labelled Clear search button that restores the prior card and returns focus to the search field. Term and definition faces retain the existing CSS flip, keyboard/touch controls, ARIA state, and reduced-motion behavior.

## Navigation

All views live in the same document. State owns `view`; actions transition between Home, Study, New Module, and New Concept. Navigation uses native History API entries with encoded module IDs for module-specific routes; browser Back/Forward restores the appropriate view through `popstate`, without a page reload. Changing the Study scope replaces the current Study route. All concepts has no New concept action until a module is selected.

## Study position and search

A separate versioned study-session record stores only module ID and term ID. It is validated against current course data before a Continue action is offered. Search text and card orientation are transient and never stored. At the start of a search, the State Manager remembers the prior card in memory; clearing search restores it if it still matches the active module and filters, otherwise it selects a valid match or shows the empty state. Switching modules cannot restore an incompatible prior card.

## Responsive and accessibility checks

The module grid collapses to one column on narrow screens; authoring forms stack on tablet/mobile. Study controls stack on mobile with usable touch targets. Keyboard focus is visible and moved to a view heading after Home/Study transitions. Long card definitions grow the flashcard rather than clipping. Reduced-motion preferences disable animations/transitions. Automated tests cover state/navigation and authoring; manual screen-reader and physical-device testing remain future QA work.
