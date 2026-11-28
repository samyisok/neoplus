# Tasks

## Merge

- [x] Fetch `upstream/main` (`7366b41`, 2.0.0) and compare: 646 behind, 607 ahead, base `v0.2.0`
- [x] Confirm the fork's `1.6.3` copy (`e6e4357`) is tree-identical to tag `v1.6.3`
- [x] Branch `backup/pre-2.0-sync` at the pre-merge head
- [x] Merge `upstream/main` into `sync/upstream-2.0.0`; upstream wins on every shared file
- [x] Keep `neo-ext/`, `openspec/`, `.opencode/`, `CHANGELOG.md`, `scripts/package.js`, and the fork tests

## Seams

- [x] `app/core.js`: `'uiText'` in `DEVICE_LOOK`, keep it in `applyDeviceLook`
- [x] `app/editor.js`: `NeoExt.bookOpened(book)` after `spReportState()`
- [x] `app/shelf.js`: quiet `requestPaint` (adr-021)
- [x] `app/spellcheck.js`: Look Up items and choice forwarding
- [x] `app/menu.js`: `NeoExt.uiZoom(library, true)` and `NeoExt.uiText(library)`
- [x] `index.html`: fork scripts after `app/startup.js`
- [x] `main.js`: seams 5, 6, 7, 9, with 6 anchored to `featureTemplate`
- [x] `preload.js`: bridge before the `window.neo` exposure
- [x] `backup-worker.js`: `records.json` allowlist and symlink naming
- [x] `neo-ext/check-seams.js`: new paths and ordering anchors

## Feature gate

- [x] `api.moreFeatures()`: desktop on, Pocket off (no `moreOn()` in 2.0)
- [x] Retire `scripts/simple-neo.test.js` (Simple NEO replaced by upstream Options)
- [x] Update `scripts/api.test.js` and `scripts/interface-size.test.js`

## Verify

- [x] `node neo-ext/check-seams.js`
- [x] `npm test` (1082 pass)
- [x] `npm run check:version` on `2.0.0+fork.27`
- [x] `npm run lint` — fork files clean; upstream 2.0 files fail on a pristine `upstream/main` too, so no upstream file was reformatted to satisfy them
- [x] Launch the merged build on a throwaway library; every fork e2e suite passes: `test:interface-size`, `test:sidepane`, `test:records`, `test:tags`, `test:inventory`, `test:history`, `test:ai-dictionary`, `test:dictionary`, `test:grammar`, `test:rephrase`; upstream `options.e2e.js` passes

## Version

- [x] `2.0.0+fork.27` on the merge
- [ ] Raise to `2.0.0+fork.28` when this change is archived
