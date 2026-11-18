# Tasks

## 1. Enter focuses the description

- [x] 1.1 Add a failing e2e case to `scripts/records.e2e.js`: choose + Record, type a title, press Enter, then assert the new row is open, its details stay hidden, and `document.activeElement` is that row's `.neo-record-text`. Verify `npm run test:records` fails before the implementation.
- [x] 1.2 Pass whether Enter or blur ended the draft from `draftRow` to `commitDraft`, add one `focusDescription(id)` helper in `neo-ext/records.js`, unfurl the record's actual group (`res.record.folderId || 'unsorted'`) before rendering when Enter created the record, and call the helper after the render. Verify 1.1 passes.
- [x] 1.3 Reuse the helper in `openFromSelection`’s Create branch, unfold Unsorted when that group is folded, and add a case proving the phrase-created record lands focused in its visible description; verify `npm run test:records` and `npm run test:tags` pass.

## 2. Blur, folder headings, and folded groups

- [x] 2.1 Add failing e2e cases: choosing + beside a folder heading and pressing Enter focuses the new description; clicking away from the title commits the record but leaves focus in the clicked search field; adding to a folded group unfolds it and lands focus on a description whose row is visible (`offsetParent !== null`). Implement any missing behavior and verify `npm run test:records` passes.
- [x] 2.2 Verify focus is presentation only: creating and focusing a record still adds exactly one record, writes the same `records.json`, leaves the chapter/undo state alone, and does not open metadata. Add the assertions to the same e2e and verify `npm run test:records` passes.

## 3. Documentation

- [x] 3.1 Add an **Enter opens the description (adr-024)** section to `AGENTS.md` beside the records sections: Enter vs blur, folded group, one focus helper, and no persistence. Verify `grep -n "Enter opens the description (adr-024)" AGENTS.md` finds it and names every touched file.
- [x] 3.2 Confirm no new strings or i18n scanner changes are needed; verify `git diff` leaves `scripts/i18n.js` and `locales/_template.json` unchanged and `npx oxlint` passes on the changed files.

## 4. Integration and review

- [x] 4.1 Run `npm test` and `npm run lint`; the suite passes and every changed file is clean, while repo-wide lint may still report the known pre-existing `app.js`/`main.js` errors.
- [x] 4.2 Run `npm run test:records && npm run test:tags` in a real launch and verify Enter, folder +, blur, folded groups, Create Record…, and Simple NEO.
- [x] 4.3 Run the code review gate on the implemented diff: `grasp-verify`, `ddd-verify`, `ts-cop`, and the `code-reviewer` agent; run `security-reviewer` only if the diff touches IPC, preload, filesystem paths, secrets, or a dependency. Fix blockers, re-run the failed reviewer plus `npm run lint && npm test`, and record the verdicts here.
- [x] 4.4 Run `openspec validate adr-024-record-description-focus --strict` before `/opsx-sync`.
- [x] 4.5 Run `/opsx-sync`, validate, then `openspec archive adr-024-record-description-focus -y`; verify the archived folder keeps the `adr-024-` prefix and is the highest ADR.
- [x] 4.6 Add a `Changed` entry to `CHANGELOG.md` keyed `2026-11-18-adr-024-record-description-focus`; verify the key appears once and no existing entry moved.
- [x] 4.7 Raise the fork version to `1.6.3+fork.24` in `package.json` and the root of `package-lock.json`; run `npm run check:version`, reinstall with `~/.local/bin/neo-reinstall`, and commit with the project's `ADR-024:` message.
