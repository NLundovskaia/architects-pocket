# ADR-007: Separate Local Storage for the Personal Learning Library

- **Status:** Accepted
- **Date:** 2026-12-03

## Context

Learners need to add their own modules and concepts without editing the four source-derived course datasets or mixing personal content into course progress metadata. A personal concept may belong either to a built-in course module or to a personal module. Saved data may be malformed, unavailable, or exceed browser quota; silently replacing it or showing unsaved content as persisted would risk user trust and data loss.

## Decision

- Store user-authored modules and concepts in the separate versioned key `architects-pocket:user-glossary:v1`, using an envelope with `schemaVersion`, `modules`, and `terms`.
- Keep course JSON read-only. Personal modules use `sourceDocument: "user-created"`; personal concepts use `source.document: "user-created"` and `source.section: "Personal glossary"`.
- Validate the complete personal dataset against built-in module/term identities before both loading and writing. Concepts may reference built-in or personal modules, but personal modules must have names unique against built-in and personal modules.
- Use secure opaque UUIDs with distinct `user-module:` and `user-concept:` prefixes; never derive identity from names or array positions.
- Persist the fully validated candidate envelope before changing the live State Manager collections. On write failure, keep the current catalog unchanged and retain form values.
- Preserve corrupt/invalid saved bytes. Disable personal authoring for that session and present a clear warning rather than overwriting unknown content.
- Treat a stored JSON `null` as invalid. Require a validated raw snapshot before writing, compare the current bytes to it immediately before saving, and reject stale snapshots. Personal candidates must retain existing records and envelope fields; currently supported authoring is append-only.
- Keep learning statuses in `architects-pocket:learning-progress:v1`, demo status in `architects-pocket:demo-progress:v1`, and the study position in `architects-pocket:study-session:v1`.
- Apply the same snapshot check to progress and session writes. Preserve unknown progress records and envelope fields, and do not overwrite an invalid or unresolvable saved session. Show unsaved-change notices on Home and Study.
- Reject exact duplicate concepts in a module. Require explicit confirmation before adding a same-name concept with a different definition, and preserve both source-specific records.

## Consequences

- Personal content participates in search, module navigation, progress, learning-status persistence, and validated study-session restoration after successful save.
- The user glossary can be backed up or exported in the future without changing the course data contract.
- LocalStorage remains browser-profile scoped and has no cross-device synchronization.
- The raw-byte check and `setItem` are separate operations, not an atomic compare-and-swap. Concurrent writes between them, and changes reverted to identical bytes, can escape detection. Conflicts are not automatically merged; reloading discards unsaved in-memory progress. These safeguards do not establish or solve the root cause of any previous data loss.
- Arbitrary JSON import/export, editing/deletion of saved personal content, recovery tooling for corrupted storage, and progress export/reset remain future work.
- Built-in source documents and derived course content remain local-use materials; this ADR does not grant redistribution rights.
