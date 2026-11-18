# Tasks

## 1. Details rules and collapsed rendering

- [x] 1.1 Add `scripts/record-details.test.js` with failing cases for `neo-ext/lib/record-details.js`: an explicit open shows details, a tag match shows them unless explicitly closed, toggle moves an id between the two sets, `forget` removes both, `resetSearch` clears only closes, and `clear` empties both; verify the test fails because the module does not exist, then implement the pure module and verify it passes.
- [x] 1.2 Load `neo-ext/lib/record-details.js` before `records-list.js` in the marked `index.html` seam, add it to `neo-ext/check-seams.js`, and add failing e2e cases: an expanded record shows its title, description, and a **Details** button, while the folder select, profile chips, and tag chips are absent; choosing Details reveals them; choosing it again hides them; a record with no metadata still offers Details and reveals the add controls; a newly created record opens with details hidden; `aria-expanded` follows the state. Verify `npm run test:records` fails on the UI cases, and `node neo-ext/check-seams.js` passes.
- [x] 1.3 Implement the Details button and the hidden metadata row in `neo-ext/records-list.js`, add the labels to `neo-ext/locales/en.json`, and style the quiet button, chevron, and metadata spacing in `neo-ext/neo-ext.css` at the fork's `--ui-text` scale; verify 1.2 passes.
- [x] 1.4 Add a `showDetails(title)` e2e helper and update every existing folder, profile, tag, and cap case that reads metadata right after opening a row to choose Details first; verify `npm run test:records` passes with no behavior change once details are open.

## 2. Details are for the moment

- [x] 2.1 Add failing e2e cases: showing Details, folding the record, and reopening it leaves details hidden; leaving Records and returning leaves every record hidden; reloading the app leaves every record hidden; the toggle writes no `records.json`, `localStorage`, chapter, or `book.json` state. Wire `state.details` from the pure module into `records.js`, call `forget` on fold, and `clear` on view leave and book switch; verify the cases and 1.4 pass.
- [x] 2.2 Add failing keyboard cases: Tab reaches **Details**, Enter and Space toggle it, focus stays on the control, and hidden controls cannot be reached by Tab. Implement any missing behavior and verify `npm run test:records` passes.

## 3. Tag search opens what it matched

- [x] 3.1 Add failing e2e cases: a search that matches only a tag opens that record's details and shows the tag; a title-only or description-only match leaves details hidden; closing auto-opened details keeps them closed while the same query stays; clearing and running the search again auto-opens once more. Implement the derived auto-open and the `detailsClosed` guard through the pure module in `neo-ext/records-list.js` and `neo-ext/records.js`, then verify `npm run test:records` passes.
- [x] 3.2 Run `npm run test:tags` and verify selection-created records, tag find, the tag eye, and Simple NEO are unchanged by the disclosure.

## 4. Documentation

- [x] 4.1 Add a **Record metadata disclosure (adr-023)** section to `AGENTS.md` beside the records sections: hidden by default, one Details control, the pure details state, tag-match auto-open, and no persisted setting; verify `grep -n "Record metadata disclosure (adr-023)" AGENTS.md` finds it and names every touched file.
- [x] 4.2 Confirm the new strings live in `neo-ext/` through `x()`/`tx()` and `neo-ext/locales/en.json`; verify the diff leaves `scripts/i18n.js` and `locales/_template.json` unchanged, and `npx oxlint` passes on the changed files.

## 5. Integration and review

- [x] 5.1 Run `npm test` and `npm run lint`; the suite passes and every changed file is clean, while repo-wide lint may still report the known pre-existing `app.js`/`main.js` errors.
- [x] 5.2 Run `npm run test:records && npm run test:tags` in a real launch and verify the disclosure, folder/profile/tag edits, per-book profiles, tag search, and Simple NEO work against a throwaway library.
- [x] 5.3 Run the code review gate on the implemented diff: `grasp-verify`, `ddd-verify`, `ts-cop`, and the `code-reviewer` agent; run `security-reviewer` only if the diff touches IPC, preload, filesystem paths, secrets, or a dependency. Fix blockers, re-run the failed reviewer plus `npm run lint && npm test`, and record the verdicts here.
- [x] 5.4 Run `openspec validate adr-023-record-metadata-toggle --strict` and verify it passes before `/opsx-sync`.
- [x] 5.5 Run `/opsx-sync`, validate, then `openspec archive adr-023-record-metadata-toggle -y`; verify the archived folder keeps the `adr-023-` prefix and is the highest ADR.
- [x] 5.6 Add a `Changed` entry to `CHANGELOG.md` keyed `2026-11-18-adr-023-record-metadata-toggle`; verify the key appears once and no existing entry moved.
- [x] 5.7 Raise the fork version to `1.6.3+fork.23` in `package.json` and the root of `package-lock.json`; run `npm run check:version`, reinstall with `~/.local/bin/neo-reinstall`, and commit with the project's `ADR-023:` message.
