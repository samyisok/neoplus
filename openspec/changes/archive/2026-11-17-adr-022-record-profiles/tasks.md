# Tasks

## 1. Profile rules in the store (red, then green)

- [x] 1.1 Add `scripts/record-profiles.test.js` with failing cases for the new pure module `neo-ext/lib/record-profiles.js`: name trimming, the reserved **All Records**, the 200-character cap, identity keys, the active-profile add cap, the total-row validation cap, active reading, and the membership event merge. Verify `node --test scripts/record-profiles.test.js` fails because the module does not exist yet, not on a typo.
- [x] 1.2 Implement `neo-ext/lib/record-profiles.js` as the one owner of profile identity, limits, validation, active reading, and event merge; verify 1.1 passes and the module has no DOM or filesystem access.
- [x] 1.3 Add failing store cases to `scripts/record-profiles.test.js` for an empty store that includes `profiles`, an old `records.json` with no `profiles` field reading as no profiles, a malformed profile or membership dropped alone, profile names unique without regard to case, and a membership to a missing profile hidden but kept. Verify the cases fail for the missing behavior.
- [x] 1.4 Implement the profile array, profile validation, `activeProfiles` / `findProfile` / `recordProfiles` / `recordsInProfile`, and `addProfile` / `renameProfile` / `deleteProfile` in `neo-ext/lib/records-store.js`, delegating every profile rule to the module and refusing to load without it; verify 1.3 and `node --test scripts/records-store.test.js` pass.
- [x] 1.5 Add failing membership cases: the per-record active cap refuses an add while reading never drops one, add and remove write an event, re-adding a profile the record left reactivates the same event instead of adding a row, and `addRecord` takes the optional profile ids; implement `addProfileToRecord`, `removeProfileFromRecord`, and the `addRecord` argument, then verify the cases and `scripts/records-store.test.js` pass.
- [x] 1.6 Add failing merge cases: two devices adding different profiles to one record both survive, a removal beats an older membership, a profile deletion is final, a recreated name gets a fresh identity, two independently created same-name profiles both survive, and an old file keeps every record under All Records; then implement the profile and membership merge through the module and verify the cases pass.
- [x] 1.7 Verify the store boundary accepts the new fields: `node --test scripts/records-store.test.js scripts/records-search.test.js scripts/records-ipc.test.js scripts/records-backup.test.js scripts/record-profiles.test.js` all pass, including a merged file that a later read normalizes unchanged.

## 2. Profile bar, filtering, and per-book choice

- [x] 2.1 Add `scripts/record-profile-choice.test.js` with failing cases for the pure `neo-ext/lib/record-profile-choice.js`: unreadable or non-object stored text reads as empty, a valid choice for this book returns, a deleted or missing profile returns null, the map is pruned to its bound with the most recent choice kept, and `remember` does not mutate its input; implement the module and verify the test passes.
- [x] 2.2 Add failing end-to-end cases to `scripts/records.e2e.js`: the bar lists All Records first then profiles, creating a profile filters the list, All Records restores every record, search inside a profile ignores records of other profiles, and an empty profile shows its empty state; verify `npm run test:records` fails on those cases before the UI exists.
- [x] 2.3 Implement the bar rendering in a new `neo-ext/records-profiles.js`, wire its state and actions from `neo-ext/records.js`, place the bar as the first child of the existing sticky records toolbar before the search field, filter and group the list by the selected profile in `neo-ext/records-list.js`, and style one scrolling row in `neo-ext/neo-ext.css` with `var(--ui-text, 1)` sizes; verify 2.2 passes.
- [x] 2.4 Add failing cases for renaming a profile in place and updating the record chips that name it, deleting the selected profile so the view returns to All Records while its records remain, keyboard rename and Left/Right/Home/End on the bar, and a reserved or duplicate name showing one sentence instead of a dialog; implement them in the bar module and `records.js`, then verify `npm run test:records` passes.
- [x] 2.5 Add failing cases for the remembered profile per book: a first visit shows All Records, a chosen profile returns when the book reopens, a second book keeps its own choice, a deleted remembered profile falls back to All Records without a message, a profile deleted on another device while Records is open falls back after the store read, and no library file is written by a choice; wire the choice module into `records.js` with the `neo-ext:book-opened` listener and the render-time re-resolve, then verify `npm run test:records` passes.

## 3. Profile membership on a record

- [x] 3.1 Add failing end-to-end cases: an expanded record shows profile chips apart from tag chips, adds a second profile, appears under both filters and exists once, removes one membership while keeping the record, and a new record created in a selected profile joins it while one created in All Records has none; verify `npm run test:records` fails on those cases.
- [x] 3.2 Implement the profile row on an expanded record (keyboard-operable chips, the **Add profile…** select, add/remove actions) in `neo-ext/records-list.js` and `neo-ext/records.js`, and pass the selected profile to every new-record path, including a folder heading's **+**; verify 3.1 passes and `npm run test:records` is green.
- [x] 3.3 Verify persistence: reload the app after adding a record to two profiles and confirm both survive through `records.json`'s existing read/write merge, with the per-record cap refusing a further add and explaining why; add the case to `scripts/records.e2e.js` and verify `npm run test:records` passes.

## 4. Profile-aware selection commands

- [x] 4.1 Add failing cases for the right-click path: **Create Record…** while a profile is selected adds the new record to that profile as well as its tag, and **Find Record…** switches the bar to All Records before showing the tagged record even when another profile is selected, and that All Records choice is remembered for the book; verify the cases fail in `scripts/records.e2e.js` (or `scripts/record-tags.e2e.js` for the menu hand-off) before the change.
- [x] 4.2 Update `openFromSelection` in `neo-ext/records.js` so create uses the current profile and find persists All Records before searching; verify 4.1 passes and `npm run test:tags` still passes.

## 5. Documentation

- [x] 5.1 Add a **Record profiles (adr-022)** section to `AGENTS.md` beside the other fork features: `profiles` in `records.json`, the membership events, the per-device per-book `localStorage` choice, and desktop-only scope; verify the section names every file the feature touches and that `grep -n "Record profiles (adr-022)" AGENTS.md` finds it.
- [x] 5.2 Confirm the new writer-visible strings live in `neo-ext/` through `x()` and none was added to `scripts/i18n.js`'s scanner; verify the diff leaves `scripts/i18n.js` and `locales/_template.json` unchanged by this feature, and that `npm run lint` passes on the new files.

## 6. Integration and review

- [x] 6.1 Run `npm run lint && npm test`; the suite passes (923) and every changed file passes `oxlint`, while repo-wide `npm run lint` still reports pre-existing `app.js`/`main.js` errors this change does not touch. One existing store test assertion was updated because `empty()` now carries `profiles: []`; no upstream test was edited.
- [x] 6.2 Run `npm run test:records && npm run test:tags` in a real launch and verify the profile bar, membership, per-book memory, and the Create/Find menu paths all work against a throwaway library.
- [x] 6.3 Verify a library with profiles backs up and restores: the daily zip and File → Backup Book… carry the same `records.json`, and `scripts/records-backup.test.js` names no left-out records file.
- [x] 6.4 Run the code review gate on the implemented diff (`git diff` against the commit the work started from; this checkout has no `fork` branch): `grasp-verify`, `ddd-verify`, `ts-cop`, and the `code-reviewer` agent; run `security-reviewer` only if the diff touches IPC, preload, filesystem paths, secrets, or a dependency. Fix blockers, re-run the failed reviewer plus `npm run lint && npm test`, and record the verdicts here.
- [x] 6.5 Run `openspec validate adr-022-record-profiles --strict` and verify it passes before `/opsx-sync`.
- [x] 6.6 Run `/opsx-sync`, `openspec validate adr-022-record-profiles`, then `openspec archive adr-022-record-profiles -y`; verify the archived folder keeps the `adr-022-` prefix and is the highest ADR.
- [x] 6.7 Add an `Added` entry (the feature is new, not a change to existing behavior) to `CHANGELOG.md` keyed `2026-11-17-adr-022-record-profiles`; verify the key appears once and no existing entry moved.
- [x] 6.8 Raise the fork version to `1.6.3+fork.22` in `package.json` and the root of `package-lock.json`; run `npm run check:version`, reinstall with `~/.local/bin/neo-reinstall`, and commit with the project's `ADR-022:` message.
