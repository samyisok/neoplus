# Proposal

## Why

Ten-plus ADRs of GRASP/DDD reviews left a recurring set of structural findings:
large controllers, mixed rendering/state/persistence responsibilities, repeated
rules, and services that combine settings policy with runtime work. Most were
accepted as advisories while the features shipped. They now slow every change
and make the next bug harder to see. The full list is collected in
[`backlog.md`](backlog.md).

## What Changes

- Refactor the records stack: split the store's folder/tag/profile mutations
  from its facade, centralize the timestamp touch and title comparator, and
  separate pane state/actions from row rendering and DOM focus.
- Split `grammar.js` into controller and session/request wiring; split
  `word-context.js` into a coordinator and a feature-hook/ghost-gate module.
- Split `ai-dictionary-main.js` into settings/key policy and lookup/session
  orchestration.
- Split `inventory.js` into pane view, modal, log, reconciliation, and book-text
  adapter modules.
- Split `neo-ext/main.js` into backup handler/policy/menu/IPC wiring, read book
  metadata through one fork-owned helper, and route `boot.js`'s direct `book`/`t`
  reads through `NeoExtApi`/`api.js`.
- Replace `settings.js`'s control-type chain with a registry and separate
  settings groups.
- Keep behavior, stored files, public globals, IPC names, and Pocket copy
  unchanged.

**No spec changes.** This is a pure refactor; `.openspec.yaml` sets
`skip_specs: true`.

**Fork-only boundary:** every finding is in a module the fork owns under
`neo-ext/`. Upstream `app.js`, `main.js`, `preload.js`, `backup-worker.js`,
`covers.js`, `styles.css`, and `index.html` stay untouched except for the
existing marked seams; no upstream finding or missing upstream feature is
fixed here. A fork-owned helper replaces any temptation to edit core metadata
code.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No requirement, user-visible behavior, storage shape, or boundary changes.

## Impact

- `neo-ext/lib/records-store.js` — facade plus extracted folder/tag/profile
  mutation modules; `touch` and one comparator.
- `neo-ext/records.js` — pane controller, profile/details actions, view-focus
  helper.
- `neo-ext/records-list.js` — row/details renderer and shared chip/draft
  helpers.
- `neo-ext/grammar.js`, `neo-ext/word-context.js` — controller/session/hook
  split.
- `neo-ext/ai-dictionary-main.js` — settings/key module plus lookup/session
  service.
- `neo-ext/inventory.js` — pane/modal/log/reconcile/book-text modules.
- `neo-ext/main.js`, `neo-ext/boot.js` — backup/menu/IPC split, metadata helper,
  API routing.
- `neo-ext/settings.js` — control registry and group modules.
- Tests: existing `npm test`, `test:records`, `test:tags`, `test:inventory`,
  `test:grammar`, `test:ai-dictionary`, `test:sidepane`, `test:history`; new
  architecture/import checks where a split can silently drop an export.
- No change to `records.json`, `library.json`, `book.json`, chapters,
  snapshots, backups, History, Simple NEO behavior, or Pocket.
