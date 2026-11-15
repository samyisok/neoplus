# Tasks

## 1. Settings rules

- [x] 1.1 Write `scripts/dictionary-config.test.js` first: defaults, capped endpoint/model/prompt, `storedSettings` keeping `keyCleared`, resolution from the AI Dictionary block over the resolved AI Grammar block, the built-in defaults when both are empty, and the `dictionary-key` secret name. Run `node --test scripts/dictionary-config.test.js` and confirm it fails on the missing module.
- [x] 1.2 Create `neo-ext/lib/dictionary-config.js` with `ENDPOINT`, `MODEL`, `MAX_ENDPOINT`, `MAX_MODEL`, `MAX_PROMPT`, `SECRET`, `defaultSettings`, `storedSettings`, `normalizeSettings`, and `systemFor`; run the test until green.
- [x] 1.3 Add `unreadable`, `noclose`, and `word` to `neo-ext/lib/rephrase-reasons.js` with fixed sentences, assert in `scripts/dictionary-config.test.js` that each maps to a non-empty sentence, and verify `node --test scripts/dictionary-config.test.js scripts/grammar-main.test.js scripts/rephrase-main.test.js` still passes.

## 2. Prompt and answer format

- [x] 2.1 Write `scripts/dictionary-prompt.test.js` first: the system turn names a possible misspelling and treats context as data; the user turn carries `<word>`, the containing paragraph, and the before/after paragraphs; a custom system prompt replaces the built-in one; angle-bracket delimiters in manuscript text are stripped; each part is capped. Confirm the test fails.
- [x] 2.2 Create `neo-ext/lib/dictionary-prompt.js` with `DICTIONARY_SYSTEM`, `asData`, `MAX_CONTEXT`, `MAX_REFERENCE`, and `dictionaryMessages`; run the test until green.
- [x] 2.3 Write `scripts/dictionary-answer.test.js` first: JSONL lines group by case-insensitive word in first-appearance order; `adj`/`adv` map to adjective/adverb; empty definitions, unknown parts of speech, over-long words, and over-three-word candidates are dropped; five candidates and four senses survive the caps; duplicates collapse; an object inside a code fence is read; `NONE`, prose with no object, and an empty answer are reported as no-close or unreadable. Confirm it fails.
- [x] 2.4 Create `neo-ext/lib/dictionary-answer.js` with the pure parser and caps (`MAX_CANDIDATES = 5`, `MAX_SENSES = 4`, `MAX_WORD = 40`, `MAX_WORDS = 3`, `MAX_DEFINITION`, `MAX_SYNONYMS = 5`, `MAX_EXAMPLE`); run the test until green. The module is loaded by the main service, not by the window.

## 3. Main-process service

- [x] 3.1 Add `scripts/ai-dictionary-main.test.js` (red first) for: `start` snapshots endpoint, model, and system prompt but never the key; `dictionary-key` wins, then the key Grammar resolves, then `rephrase-key`, and `keyCleared` stops the chain; `run` rejects a remote endpoint, an empty word, and an over-cap context; a stub loopback server receives `temperature: 0`, `max_tokens: 1200`, the word and context as data; the service returns parsed candidates, not raw model text; an unreadable first answer is retried once and a second failure returns the fixed reason; `NONE` returns no-close without a retry; `end` aborts; settings get/save/validate follow the AI Grammar shape and refuse a broken `settings.json`; Test connection sends a stored key only to the stored endpoint. Confirm the test fails.
- [x] 3.2 Create `neo-ext/ai-dictionary-main.js` with the session map (15-minute TTL, at most eight), settings get/save/validate, Test connection, the key chain, the parser call, the one-retry rule, one request at a time, and the 90-second timeout; resolve the endpoint and model with `dictionary-config.js` over the AI Grammar block and then the Rewrite block. Run the test until green.
- [x] 3.3 Wire `ai-dictionary-main.js` into `neo-ext/main.js` beside `grammar-main.js`, add `start`, `run`, `end`, `get`, `save`, `validate`, and `test` handlers with the `neo-ext:ai-dictionary-*` names, and add the matching methods to the `NeoForkNative` block in `preload.js`; extend `scripts/ai-dictionary-main.test.js` to assert every handler is registered, and run it green.

## 4. Capture and menu entry

- [x] 4.1 Write `scripts/ai-dictionary-menu.test.js` first: one resolved word offers the item; two words, a non-editable surface, non-English spellcheck, and Show More Features off offer nothing; the item sits after Dictionary… and before Thesaurus…; the macOS Look Up table offers it and routes its own choice; a capture records the word, the containing paragraph, and the neighbouring paragraphs, and makes no request and no write. Confirm it fails.
- [x] 4.2 Create `neo-ext/ai-dictionary.js` with `capture(selection)`, `has()`, `lookUpItem`, `lookUpChoice`, and an `openPending` stub for task 5.4; extend `neo-ext/word-context.js` to call the capture and to add the feature to the Look Up table between Dictionary… and Thesaurus…; run the menu test until its capture and Look Up assertions are green.
- [x] 4.3 Wire the entry through the processes: add `menuItem` to `ai-dictionary-main.js`, register it in `neo-ext/main.js`'s menu registry at order 15, and add the `ai-dictionary-open` route to `neo-ext/boot.js`; add `ai-dictionary-window.js` and `ai-dictionary.js` to `index.html` after `boot.js` and to the `index.html` anchor list in `neo-ext/check-seams.js`; run the menu test green and `node neo-ext/check-seams.js`.
- [x] 4.4 Verify the ordering with a real native menu: `node --test scripts/ai-dictionary-menu.test.js scripts/dictionary-menu.test.js scripts/thesaurus-menu.test.js`, then `npm run lint`.

## 5. Lookup window

- [x] 5.1 Write `scripts/ai-dictionary-view.test.js` first: several candidates render in model order with a one-line preview; choosing one replaces the list with its grouped senses, definitions, synonyms, and quoted example; one candidate renders its entry immediately; **All words** returns to the list; Esc, the close control, and a backdrop click close and return focus; Tab stays inside; another dialog blocks opening; model text with `<b>` stays literal; a failure shows its fixed sentence and Try again; `NONE` says no close word was found; a late answer after close or switch-off does nothing. Confirm it fails.
- [x] 5.2 Create `neo-ext/ai-dictionary-window.js`; run the view test until green.
- [x] 5.3 Write `scripts/ai-dictionary-css.test.js` first for the window's classes being scaled by `--ui-text` and for the dialog layer, then add the window's styles to `neo-ext/neo-ext.css` and make it green; add the window's English strings to `neo-ext/locales/en.json`.
- [x] 5.4 Implement `openPending` in `neo-ext/ai-dictionary.js`: refuse another modal, start the session, call `run`, render the candidates the service returns, show the fixed reason when it fails, abort and discard on close or Show More Features off, and never hold a writable range. Extend `scripts/ai-dictionary-view.test.js` for the failure and discard paths and run it green.

## 6. Settings tab

- [x] 6.1 Write `scripts/ai-dictionary-settings.test.js` first: the group registers under the tab `AI Dictionary`; it shows only with Show More Features on; it renders Endpoint, Model, API key, Prompt, Test connection, and Restore default prompt; inherited endpoint and model appear as placeholders; an untouched default prompt saves as empty; an empty endpoint or model saves empty; a failed load shows a note and refuses Save; Save validates before it writes and reports a refused key. Confirm it fails.
- [x] 6.2 Create `neo-ext/ai-dictionary-settings.js`, add it to `index.html` after `grammar-settings.js`, and add its tab and label strings to `neo-ext/locales/en.json`; run the test until green.
- [x] 6.3 Check the tab and its fallbacks in the running app with `NEO_TRY_DIR=/tmp/neo-adr-020 npm start`: type an endpoint and model, save, reopen and confirm the placeholders follow AI Grammar; `npm run lint` passes.

## 7. Integration and documentation

- [x] 7.1 Add `scripts/ai-dictionary.e2e.js` with a stub loopback server: right-click a misspelled word, choose AI Dictionary…, see candidates, choose one, read senses and synonyms, close; a one-candidate answer opens the entry directly; `NONE` shows the no-close sentence; a remote endpoint in Settings is refused; Show More Features off removes the item; the chapter and `book.json` are byte-for-byte unchanged. Add `"test:ai-dictionary": "electron scripts/ai-dictionary.e2e.js"` to `package.json` and run it.
- [x] 7.2 Add an **AI Dictionary (adr-020)** section to `AGENTS.md` covering the file set, the settings fallback chain, the answer format, the read-only rule, and the tests; verify the section names every new file.
- [x] 7.3 Run `openspec validate adr-020-ai-dictionary --strict`, `npm run lint && npm test`, and `npm run test:ai-dictionary`; fix any regression without editing an upstream `// ---- … rules ----` test. `npm test` (875) and the focused e2e pass; every changed file passes `oxlint`, while repo-wide `npm run lint` still reports pre-existing errors in `app.js` and `main.js`.

## 8. Review, version, and archive

- [x] 8.1 Review the implemented diff: run `grasp-verify` and `ddd-verify` on `git diff fork...HEAD` and fix blockers in the code. The planning review is already recorded in `review.md` and its findings are folded into these tasks.
- [x] 8.2 Run `code-reviewer` and `security-reviewer` on `git diff fork...HEAD` (the diff touches IPC, preload, loopback network, and encrypted secrets); record each verdict and any accepted advisory in this file. Code review: no remaining blockers after fixes. Security review: the first full-diff dispatch returned `unreviewed` (could not read files); a narrow `security-reviewer` pass completed with no blockers. Its low advisories were fixed (test-connection caps, fail-closed settings check, no guessed secret name) and the two accepted advisories are recorded in `review.md`.
- [x] 8.3 Raise the fork version to `1.6.3+fork.20` in `package.json` and the root of `package-lock.json`, run `npm run check:version`, and confirm it prints upstream 1.6.3, fork 20.
- [x] 8.4 Run `/opsx-sync`, `openspec validate adr-020-ai-dictionary`, then `openspec archive adr-020-ai-dictionary -y`, merge the branch back into `fork`, and reinstall with `~/.local/bin/neo-reinstall`. Archive applied both deltas inline (the CLI has no separate sync command); this checkout has no `fork` branch, so the work stays on `main`, the fork line; `neo-reinstall` built and installed 1.6.3+fork.20.
