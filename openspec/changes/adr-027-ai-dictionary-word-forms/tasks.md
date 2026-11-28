# Tasks

## 1. Baseline and guardrails

- [ ] 1.1 Run `npm run test:ai-dictionary`, `npm test`, and `node neo-ext/check-seams.js`; record the baseline in this change (the existing grammar settings e2e failures, if still present, are a separate baseline and out of scope). Verify the recorded run names every failing test so a later failure is not blamed on this change.
- [ ] 1.2 Confirm the frozen surface before touching code: `neo-ext:ai-dictionary-start/run/end` names, the `NeoAiDictionary*` globals, `window.NeoForkNative` methods, and `index.html` script order are unchanged by this change. Verify `git diff --stat` shows no change to `index.html`, `preload.js`, or `neo-ext/check-seams.js` at the end of the change.

## 2. The forms prompt

- [ ] 2.1 Write `scripts/dictionary-forms-prompt.test.js` first, asserting a fixed `FORMS_SYSTEM`, caps (`MAX_WORD` 40, `MAX_POS`, `MAX_DEFINITION` 400), the `<word>`/`<pos>`/`<definition>` user turn, no `<context>` or `<before>`/`<after>` in it, and delimiter stripping for every value. Run it and confirm it fails because the module does not exist.
- [ ] 2.2 Implement `neo-ext/lib/dictionary-forms-prompt.js` (UMD-lite, strict, pure, main-process only) until 2.1 passes; verify the definitions prompt module is untouched and `node --test scripts/dictionary-forms-prompt.test.js` is green.
- [ ] 2.3 Assert the prompt asks for `word`, `label`, `pos`, and an `example` in plain English that uses the form, forbids multi-word tense phrases, and tells the model that a word with no further forms answers `NONE`; verify those sentences are asserted in the same test file, not only in a comment.

## 3. The forms answer parser

- [ ] 3.1 Write `scripts/dictionary-forms-answer.test.js` first: JSONL, JSONL in a code fence, one-line array, prose lines skipped, `NONE`, empty answer, missing `word`/`label`/`pos` dropped, `adj`/`adv` mapped, `pos` outside the candidate's list dropped, over-long word/label/example dropped, duplicate `(word,label)` collapsed, twelve-form cap in answer order. Run it and confirm it fails for the missing module.
- [ ] 3.2 Implement `neo-ext/lib/dictionary-forms-answer.js` with `parse(source, { pos })` until 3.1 passes; verify `node --test scripts/dictionary-forms-answer.test.js` is green and the module imports nothing.
- [ ] 3.3 Verify an unreadable answer returns a fixed reason (`unreadable`) and never a partial form list, and that a hyphenated form such as `mothers-in-law` is accepted while a two-word phrase is not.

## 4. The forms request in the main service

- [ ] 4.1 Extend `scripts/ai-dictionary-main.test.js` (or add `ai-dictionary-forms-main.test.js` if the existing file fakes too much of the session) with a failing test that `run({ session, kind: 'forms', ... })` sends exactly one request whose user turn holds the word, its parts of speech, and its first definition, and no story paragraph. Run it red.
- [ ] 4.2 Implement `runForms` in `neo-ext/ai-dictionary-main.js`, dispatched from `run` by `kind` after the session is taken (never calling `take` twice), reusing the session's endpoint/model/key, `client.postChat`, `temperature: 0`, the existing timeout, and the existing one-silent-retry rule; verify 4.1 is green and the definitions path's test still passes unchanged.
- [ ] 4.3 Test and enforce the refusals: missing word, word over 40 characters, more than one token, more than four parts of speech, definition over 400 characters, an expired session, and a busy session each return the fixed reason they already use (`empty`, `limits`, `session`, `busy`) with no request sent.
- [ ] 4.4 Test that the forms failure path logs the reason only: assert the log call receives no word, definition, endpoint, key, or prompt, and that `NONE` returns `{ ok: true, none: true, forms: [] }`.
- [ ] 4.5 Verify `maxTokens` for the forms request is its own constant (about 1,000, enough for twelve forms with examples) and that the definitions request's `maxTokens` (1200) is unchanged.

## 5. The Forms section in the window

- [ ] 5.1 Extend the fake DOM and `scripts/ai-dictionary-view.test.js` with failing cases: an entry renders a Forms host after its senses, pending shows a `role="status"` line without moving focus, ready shows form word + label + example as text, empty shows the base row and the "no other forms" line, and failed shows a **Try again** button inside the Tab ring.
- [ ] 5.2 Implement the section in `neo-ext/ai-dictionary-window.js` (`renderEntry` host, `setForms(key, value)`, composed base row, `focusables` handling) until 5.1 is green; verify the candidate list view never shows a Forms section and the entry still focuses the word as before.
- [ ] 5.3 Test and implement the cache key: the same spelling with different parts of speech keeps separate entries, a cached candidate renders without calling `onForms` again, and a result for a key no longer on screen is ignored rather than painted into the current entry.
- [ ] 5.4 Verify markup safety: a form or example containing `<i>` or `&amp;` becomes text, and Esc/close/backdrop still restore focus to the editor with forms pending.

## 6. Wiring the request to the section

- [ ] 6.1 Add failing coverage in `scripts/ai-dictionary-view.test.js` for the `onForms(candidate)` callback: exactly one call per fresh candidate entry, none while the candidate list is shown, and the candidate payload carries word, parts of speech, and first definition only.
- [ ] 6.2 In `neo-ext/ai-dictionary.js`, wire `onForms` to a `loadForms` that calls `bridge().aiDictionaryRun({ session, kind: 'forms', ... })`, passes the result to the view, and offers **Try again** through a forms-only callback that never re-runs the definitions request; verify 6.1 is green.
- [ ] 6.2a Test and implement the expired-session path: a forms answer with reason `session` clears `session`, starts a new one as `load` does, and retries once; verify **Try again** succeeds after an expired lookup window instead of failing forever.
- [ ] 6.3 Guard the late answer: after close, after Show More Features is turned off, and after the writer moves to another candidate, the answer is dropped and no section changes. Verify with a view-level test that resolves the promise after the window closed.
- [ ] 6.4 Add the stub-server cases to `scripts/ai-dictionary.e2e.js`: one lookup makes one definitions request and then one forms request; a verb candidate shows its forms with examples; a failed forms answer leaves definitions visible and shows Try again; reopening the same candidate makes no second forms request. Verify `npm run test:ai-dictionary` is green.
- [ ] 6.5 Verify in the e2e that the forms request body contains no chapter paragraph while the definitions request still does, and that closing mid-forms leaves the chapter HTML and undo history unchanged.

## 7. Styling, language, and documentation

- [ ] 7.1 Add `.neo-ext-aidict-forms*` rules to `neo-ext/neo-ext.css`; add the new class names to `scripts/ai-dictionary-css.test.js` so every numeric `font-size` is `calc(<px> * var(--ui-text, 1))`, and verify `node --test scripts/ai-dictionary-css.test.js` is green.
- [ ] 7.2 Add the new window strings through `x()`, run `node scripts/i18n.js template`, then `node scripts/i18n.js check fr`; verify every new string is in `locales/_template.json` and no key is missing in a translated locale.
- [ ] 7.3 Update `AGENTS.md`'s AI Dictionary note with the forms request, its fixed prompt, the no-context payload, and the cache key; verify the note names the two new modules and `grep` finds them.
- [ ] 7.4 Add a `CHANGELOG.md` entry keyed `2026-11-25-adr-027-ai-dictionary-word-forms`; verify the key appears once.

## 8. Real-model spot check

- [ ] 8.1 With the configured local model, look up `fell`, `sneak`, `however`, and `species`, and record in this change what the Forms section showed for each (verbs, alternate past, no inflection, noun plural). Verify each answer is either right or absent, never a fabricated form for a word with no such form; if no key is configured, record the check as not run and why.

## 9. Integration and release

- [ ] 9.1 Re-run `npm test`, `npm run test:ai-dictionary`, and `npm run test:dictionary`; results match or improve on the 1.1 baseline with no behavior test edited to pass.
- [ ] 9.2 Run `node neo-ext/check-seams.js`, `npx oxlint` on every changed file, and `openspec validate adr-027-ai-dictionary-word-forms --strict`; verify all pass and `git diff --stat` still shows no change to upstream files or the marked seams.
- [ ] 9.3 Run `grasp-verify`, `ddd-verify`, `ts-cop`, and the `code-reviewer` agent on the implemented diff; run `security-reviewer` because a new request path handles the API key and model input. Fix blockers, re-run the failed reviewer plus `npm test`, and record the verdicts here.
- [ ] 9.4 Update the `## Purpose` of `openspec/specs/ai-dictionary/spec.md` to mention each word's forms alongside its senses, run `/opsx-sync` to fold the `ai-dictionary` delta into that spec, then `openspec archive adr-027-ai-dictionary-word-forms -y`; verify the archived folder keeps the `adr-` prefix and the main spec now carries the forms requirement and an accurate Purpose.
- [ ] 9.5 Raise the fork version to `<current upstream>+fork.<n>`, where `<n>` is the highest archived `adr-NNN` after this archive (`27` unless a later ADR archives first), in `package.json` and `package-lock.json`; run `npm run check:version`, reinstall with `~/.local/bin/neo-reinstall`, and commit with `adr-027: ...`.
