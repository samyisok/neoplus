# Tasks

## 1. Prove the interruption is gone

- [x] 1.1 Add keyless cases to `scripts/cover-text.e2e.js` first: after the existing keyed cases, set `secret:has` false, count `writeLibrary`, and assert both a direct `requestPaint(book, bookPlainText())` and an `updateCounters()` crossing at 1,001 words keep `#hint` hidden, leave no `coverArtNudged`, and make no library write; restore `secret:has` in `finally`. The direct case failed on the current toast before the fix.
- [x] 1.2 Confirm a keyed crossing still paints in the background: keep the existing `catchPaint` cases green, add a 1,001-word crossing that reaches `cover:paint`, and add the `coverArt.auto: false` case that starts nothing.

## 2. Remove the nudge, keep the painting

- [x] 2.1 In `requestPaint` (`app.js`), replace the no-key `coverArtNudged`/`writeLibrary`/toast branch with a plain `return` after `hasSecret` reports no key. Leave the painting path, `PAINT_AT`, the `coverArt.auto` gate, and `paintable` untouched; run `npm run test:cover-text` until green.
- [x] 2.2 Remove the now-unused prompt string by running `node scripts/i18n.js template`; verify `locales/_template.json` no longer contains “This story just passed {n} words” and no source call remains in `app.js`.
- [x] 2.3 Run `node scripts/i18n.js check fr` and note any now-unused translations; do not change translation files that are still valid.

## 3. Integration check

- [x] 3.1 Run `npm test`, `npm run test:cover-text`, `node neo-ext/check-seams.js`, and `npm run lint`; the suite, cover e2e, and seams are green, and the changed lines add no lint error. Repo-wide `npm run lint` still reports pre-existing `app.js` errors that this change does not touch.
- [x] 3.2 Verify in the real app: `npm start` boots on a throwaway `NEO_TRY_DIR`, and the real-app `cover-text` e2e now crosses 1,000 words with no key (no toast, no `coverArtNudged`, no `writeLibrary` call) and opens the manual Cover Art controls. The page focus/caret path is unchanged because the removed branch only ran an IPC check, a library write, and a toast.

## 4. Review, version, and archive

- [x] 4.1 Run `grasp-verify`, `ddd-verify`, and `code-reviewer` on the implemented diff; fix any blocker and record the verdicts in `tasks.md` or the commit body. GRASP: the removed branch reduces `app.js` responsibility without new coupling. DDD: no domain entities or storage boundaries touched. Code review: no production blockers; its test findings were fixed (keyed crossing, auto-off crossing, event-driven wait, `secret:has` restoration, flag-presence assertion).
- [x] 4.2 Run `/opsx-sync`, `openspec validate adr-021-no-cover-prompt`, then `openspec archive adr-021-no-cover-prompt -y`, so the archived change is the highest ADR.
- [x] 4.3 Add a `Changed` entry to `CHANGELOG.md` keyed `2026-11-15-adr-021-no-cover-prompt`; verify the key appears once and no existing entry was disturbed.
- [x] 4.4 Raise the fork version to `1.6.3+fork.21` in `package.json` and the root of `package-lock.json`; run `npm run check:version` and confirm upstream 1.6.3, fork 21; reinstall with `~/.local/bin/neo-reinstall` and commit with the project's `ADR-021:` message.
