# Design

## Context

See `proposal.md` — Why, and `backlog.md` for the finding inventory. This is a
behavior-preserving architecture refactor. The four largest clusters are the
records stack (`records.js` 866, `records-list.js` 425, `records-store.js` 631),
grammar/word context (`grammar.js` 452, `word-context.js` 373), AI Dictionary
(`ai-dictionary-main.js` 346), and inventory (`inventory.js` 810). `main.js`,
`boot.js`, and `settings.js` carry the older adr-001/adr-015 findings.

## Goals / Non-Goals

**Goals:**

- One owner per concern: data/store, controller state, rendering, transport,
  settings policy, and domain rules.
- Bring each extracted module under the project's 350-line heuristic where the
  responsibility allows it; the remaining facade should be thin.
- Keep every public global, IPC channel, menu message, stored field, and user
  behavior unchanged.
- Keep the existing tests as the behavior contract; add structural checks only
  where a split could silently drop an export or public name.

**Non-Goals:**

- New features, UI changes, storage changes, or bug fixes discovered during the
  split (those become their own change).
- Upstream file edits or seam changes.
- Pocket behavior changes.
- Moving logic out of the fork’s `neo-ext/` tree.
- Refactoring or fixing upstream `app.js`, core `main.js`, `preload.js`,
  `backup-worker.js`, `covers.js`, or `styles.css`. They stay intact; only the
  existing marked seams may change, and only when a new fork script must load.

## Decisions

### Extract by the existing ownership boundaries, not by file size alone

Records store:

- `neo-ext/lib/records-store.js` stays the public facade and owns the record
  aggregate, `normalize`, `merge`, and the exported API.
- `lib/records-folders.js` owns folder add/rename/delete and re-homing.
- `lib/records-tag-mutations.js` owns add/remove/reactivate tag.
- `lib/records-profile-mutations.js` owns add/remove/reactivate profile.
- `lib/records-order.js` owns `touch(record, now)`, `byTitleThenId`, and
  `sortByModified`.

The store calls these modules; no second copy of a rule.

Records controller/list:

- `records.js` becomes bootstrap/lifecycle and the `window.NeoRecords` facade.
- `records-state.js` owns the store, save queue, load/merge, and view state.
- `records-actions.js` owns record/folder/tag/profile commands.
- `records-view.js` owns focus and the details DOM sync.
- `records-list.js` stays the list facade; `records-row.js` owns a record row,
  description, details, profile strip, and tag strip; `records-draft.js` owns
  the draft row.

The public `NeoRecords` methods (`tagReady`, `registerView`, `tagExists`,
`lookUpItem`, `openFromSelection`, `tagScans`) stay in the facade.

Grammar / word context:

- `grammar.js` keeps selection/capture/controller and exposes the same globals.
- `grammar-session.js` owns the request lifecycle, retry, cancellation, and
  late-answer guards.
- `grammar-view.js` owns the board host/loading/failure rendering that is not
  already in `grammar-board.js`.
- `word-context.js` remains the coordinator; `word-context-hooks.js` owns the
  per-feature capture calls and the ghost/placeholder gate.

AI Dictionary:

- `ai-dictionary-main.js` keeps session, request, menu, and IPC registration.
- `ai-dictionary-settings-main.js` owns settings load/save/validate/test and the
  key fallback chain.
- `lib/dictionary-config.js` remains the pure config owner.

Inventory:

- `inventory.js` keeps the pane view/facade and `window.NeoInventory`.
- `inventory-modal.js` owns the dialog lifecycle, focus, and errors.
- `inventory-log.js` owns log rows/actions.
- `inventory-reconcile.js` owns book-text reads and anchor reconciliation.
- `inventory-book-text.js` owns the chapter/paragraph/section adapter.

Main / boot / settings:

- `neo-ext/main.js` keeps the fork init and dispatcher.
- `backup-handlers.js` owns backup IPC; `backup-policy.js` owns destination
  admissibility and one-at-a-time; `backup-book.js` owns the copy use-case.
- Book metadata reads go through one fork-owned metadata helper in
  `neo-ext/lib/` instead of parsing `book.json` in the backup path. Core files
  are not edited for this.
- `boot.js` asks `NeoExtApi` for the open book (`bookId`/`hasBook`) instead of
  reading `book` directly.
- `settings.js` keeps group registration/dialog lifecycle; `settings-render.js`
  owns the control-type registry (`path`, `text`, `checkbox`, `select`,
  `textarea`, `secret`, `profiles`, `zoom`, `button`, `note`). A new control
  type becomes a registry entry, not another `if`.

Alternative considered: keep the large files and add comments. Rejected: the
last ten reviews already show the same findings recurring; comments do not
reduce coupling.

Alternative considered: one commit per file. Rejected for review clarity; one
task/commit per ownership boundary, tests green after each.

### Public surface is frozen

Every module extraction keeps:

- `window.NeoRecords`, `window.NeoGrammar`, `window.NeoInventory`,
  `window.NeoWordContext` and their methods.
- IPC channel names (`neo-ext:*`), native bridge methods, menu action strings.
- Stored shapes in `records.json`, `library.json`, `book.json`, and sidecars.
- Pocket’s copied file list (new desktop-only modules are not added unless the
  feature already exists in Pocket).

Structural checks may assert the globals exist and the old entry files still
export the same names.

### Tests are the behavior contract

No behavior test is rewritten to make a split pass. For each extraction:

1. Run `npm test` plus the focused e2e group before the move.
2. Move code without changing branches, messages, or stamps.
3. Re-run the same tests.
4. Add only import/export checks for the new module where a missing name would
   otherwise fail at runtime.

If a test exposes an actual behavior bug, stop and record it as a follow-up; do
not change behavior inside this refactor.

## Risks / Trade-offs

- **Large diff and long review** → phase the tasks by ownership boundary; each
  phase is independently green and reviewable.
- **Script load order in index.html** → add every new script in dependency order
  and extend `check-seams.js`; the existing globals still load.
- **Hidden coupling through shared mutable state** → pass the same state/store
  objects explicitly between extracted modules; no duplicate state.
- **Upstream merge conflicts** → all files are under `neo-ext/`; do not edit
  upstream seams.
- **A split drops a public name** → add `window` surface checks and run the
  relevant e2e suites.
- **Behavior bug found mid-refactor** → stop, write it down, and move it to a
  separate ADR; do not mix fixes with moves.

## Migration Plan

No data migration. Deploy as a refactor release after the full unit/e2e suite is
green. Reverting the commit restores the old modules; no stored field or file
depends on the split.

## Open Questions

None. The backlog is explicit; any newly discovered bug is out of scope and
gets its own change.
