# Tasks

## 1. Hidden modified time in the store

- [x] 1.1 Add `scripts/record-modified.test.js` with failing cases: a new record has `modifiedAt`; title, description, folder, tag, and profile changes refresh it while duplicate/missing changes do not; an old record derives the newest existing stamp; merge keeps the larger time; the comparator orders newest first and breaks ties by title/id. Verify the file fails because the behavior does not exist.
- [x] 1.2 Implement `modifiedAt` in `neo-ext/lib/records-store.js`: record shape, creation, every real mutation, folder-delete re-homing, legacy derivation in `cleanRecord`, maximum merge, and exported `sortByModified`; verify 1.1 and `scripts/records-store.test.js` pass.
- [x] 1.3 Run `node --test scripts/records-store.test.js scripts/record-profiles.test.js scripts/records-ipc.test.js` and verify the new field round-trips without changing old record behavior or file limits.

## 2. Newest-first groups in the pane

- [x] 2.1 Add a failing e2e case to `scripts/records.e2e.js`: create two records in one folder with distinct timestamps, edit the older one, trigger a render, and assert the edited record is above the newer-created one while folder headings keep their order and Details stays hidden. Implement `model.sortByModified` in `records-list.js` per group and verify `npm run test:records` passes.
- [x] 2.2 Add failing/updated e2e checks for a new record at the top of its group when its time is distinct, a search and a selected profile preserving newest-first order, and the pure comparator's equal-time title/id tie; verify `npm run test:records` passes.
- [x] 2.3 Verify the hidden field is not rendered: card title, description, Details row, and profile/tag strips unchanged; `records.json` contains `modifiedAt` and no UI node exposes it. Add the assertion to the e2e and verify.

## 3. Documentation

- [x] 3.1 Add a **Record modified time (adr-025)** section to `AGENTS.md` beside the records sections: hidden field, every real edit, legacy derivation, max merge, group-only sort, and no UI field. Verify `grep -n "Record modified time (adr-025)" AGENTS.md` finds it.
- [x] 3.2 Confirm no new strings or i18n scanner changes are needed; verify `git diff` leaves `scripts/i18n.js` and `locales/_template.json` unchanged and `npx oxlint` passes on the changed files.

## 4. Integration and review

- [x] 4.1 Run `npm test` and `npm run lint`; the suite passes and every changed file is clean, while repo-wide lint may still report the known pre-existing `app.js`/`main.js` errors.
- [x] 4.2 Run `npm run test:records && npm run test:tags` in a real launch and verify group ordering, search/profile ordering, folder headings, Details, and Simple NEO.
- [x] 4.3 Run the code review gate on the implemented diff: `grasp-verify`, `ddd-verify`, `ts-cop`, and the `code-reviewer` agent; run `security-reviewer` only if the diff touches IPC, preload, filesystem paths, secrets, or a dependency. Fix blockers, re-run the failed reviewer plus `npm run lint && npm test`, and record the verdicts here.
- [x] 4.4 Run `openspec validate adr-025-record-modified-sort --strict` before `/opsx-sync`.
- [x] 4.5 Run `/opsx-sync`, validate, then `openspec archive adr-025-record-modified-sort -y`; verify the archived folder keeps the `adr-025-` prefix and is the highest ADR.
- [x] 4.6 Add a `Changed` entry to `CHANGELOG.md` keyed `2026-11-18-adr-025-record-modified-sort`; verify the key appears once and no existing entry moved.
- [x] 4.7 Raise the fork version to `1.6.3+fork.25` in `package.json` and the root of `package-lock.json`; run `npm run check:version`, reinstall with `~/.local/bin/neo-reinstall`, and commit with the project's `ADR-025:` message.
