# Architecture Backlog

Collected from archived GRASP/DDD reviews and re-checked against the current
tree on 2026-11-18. Findings already fixed by a later ADR are omitted.

**All targets are fork-owned files under `neo-ext/`.** `neo-ext/main.js` is the
fork module, not core `main.js`. No upstream file is in this list; upstream
`app.js`, core `main.js`, `preload.js`, `backup-worker.js`, `covers.js`, and
`styles.css` stay intact apart from their existing marked seams.

| # | Area | Finding | Source | Current state | Target |
|---|---|---|---|---|---|
| 1 | `neo-ext/lib/records-store.js` | God class, repeated timestamp touch, three title comparators | adr-005, adr-022, adr-025 | 631 lines; `record.modifiedAt = now` in 9 mutations; title/id order in 3 places | Facade plus folder/tag/profile mutation modules; one `touch`; one comparator — Landed 2026-11-28 (records-order.js). |
| 2 | `neo-ext/records.js` | God class, low cohesion, high coupling, DOM focus/details ownership | adr-005, adr-022, adr-023, adr-024 | 866 lines; 10 direct collaborators; profile/details/focus commands inside pane controller | Pane controller plus profile/details action and view-focus modules — Landed 2026-11-28 (records-state/actions/view). |
| 3 | `neo-ext/records-list.js` | God class; row, details, profile strip, drafts, folders in one renderer | adr-005, adr-023 | 425 lines | Row/details renderer and shared chip/draft helpers — Landed 2026-11-28 (records-row/draft). |
| 4 | `neo-ext/grammar.js` | God class, low cohesion, high coupling | adr-017 | 452 lines; request/session, capture, DOM, board wiring | Controller plus grammar session/request and board adapter — Landed 2026-11-28 (grammar-session/view). |
| 5 | `neo-ext/word-context.js` | God module; feature hooks and ghost/placeholder gate mixed with selection resolution | adr-017, adr-020 | 373 lines | Context coordinator plus feature-hook module — Landed 2026-11-28 (word-context-hooks). |
| 6 | `neo-ext/ai-dictionary-main.js` | Eight direct dependencies; settings/key policy mixed with lookup/session/menu | adr-020 | 346 lines | Settings/key module and lookup/session service — Landed 2026-11-28 (ai-dictionary-settings-main). |
| 7 | `neo-ext/inventory.js` | God class; pane, modal, log, reconciliation, book-text adapter | adr-008 | 810 lines | Pane view, modal, log, reconciliation, and book-text adapter modules — Landed 2026-11-28 (book-text/reconcile/log/modal). |
| 8 | `neo-ext/main.js` | Low cohesion, high coupling, application-layer policy, aggregate bypass, mechanism names | adr-001 | 419 lines; backup handlers/policy/menu/IPC in one file | Backup handler, policy, menu, and IPC wiring modules; one fork-owned book metadata helper — Landed 2026-11-28 (backup-policy/book/handlers, lib/book-meta). |
| 9 | `neo-ext/boot.js` | Direct `book` and `t` reads beside `api.js` | adr-001 | 190 lines; backup toast path reads `book` directly | Route through `NeoExtApi` — Landed 2026-11-28 (NeoExtApi.hasBook/bookId/translate). |
| 10 | `neo-ext/settings.js` | God class; control-type `if` chain | adr-001, adr-015 | 531 lines; path/text/checkbox/select/textarea/secret/profiles/zoom/button/note branches | Control-type registry and settings group modules — Landed 2026-11-28 (settings-render registry). |

## Dependency order

1. Baseline tests and architecture guardrails.
2. Shared records store and comparators.
3. Records controller, list renderer, and view focus.
4. Grammar and word-context.
5. AI Dictionary service split.
6. Inventory split.
7. Backup/main, boot, settings.
8. Documentation, full verification, archive.

## Rules for every extraction

- No behavior change, no stored-field change, no new dependency.
- Keep every existing public global and IPC name.
- Keep fork files under `neo-ext/`; no upstream file edits.
- Each step must leave `npm test` and the relevant e2e suite at baseline.
- If an extraction reveals a real behavior bug, stop and split it into its own
  change instead of hiding it in a refactor.
