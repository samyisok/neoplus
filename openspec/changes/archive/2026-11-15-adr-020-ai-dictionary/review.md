# Planning Review — adr-020-ai-dictionary

**Date:** 2026-11-15
**Scope:** `git diff HEAD` for `openspec/changes/adr-020-ai-dictionary/` (6 files, planning artifacts only)
**Method:** the project's GRASP and DDD rules translated to planning artifacts, plus cross-artifact and `openspec validate --strict` checks.
**Verdict:** no blockers remain. 10 findings, all resolved in the artifacts.

## GRASP Verification — 2026-11-15

**Files changed:** 6
**Findings:** 5

### Problems

- [x] `specs/dictionary/spec.md` + `specs/ai-dictionary/spec.md` — Two capabilities claimed the same menu contract (AI Dictionary's availability, order, Look Up entry). Resolved: the `dictionary` delta now owns only Dictionary… and Thesaurus… and their independence; AI Dictionary owns its own entry and place between them.
- [x] `tasks.md:4.2` — One task carried five files and four processes (module, word context, preload, main, boot, index), a god task that cannot be verified in one session. Resolved: split into 4.2 (renderer capture and Look Up), 4.3 (process wiring), 4.4 (menu verification).
- [x] `tasks.md:8.1` — The planning review was scheduled after implementation, against a diff that would already contain code. Resolved: planning review is this file; 8.1 now reviews the implemented diff only.
- [x] `proposal.md:Impact` — The impact list omitted `neo-ext/check-seams.js`, `neo-ext/locales/en.json`, `neo-ext/lib/rephrase-reasons.js`, `package.json`/`package-lock.json`, and `AGENTS.md`. Resolved: all are named, and 1.3/4.3/5.3/7.2/8.3 carry them.
- [x] `design.md` — The parser's location was unstated, leaving the renderer/main boundary and the retry owner ambiguous. Resolved: parsing and the one-retry rule live in the main service; the window renders validated candidates only.

### Recommendations (applied)

- Keep the shared menu in the offline capability and the new entry in its own capability, so one behavior has one owner.
- Size each wiring step to one process boundary.
- Make the plan-review and code-review gates land on the diffs they actually review.

## DDD Verification — 2026-11-15

**Files changed:** 6
**Findings:** 5

### Problems

- [x] `specs/dictionary/spec.md` — The dictionary capability reached into AI Dictionary's availability by asserting when the new entry appears. Resolved: it now states that the third entry is governed by its own requirements and cannot change the offline entries.
- [x] `specs/ai-dictionary/spec.md:3` — "in one loopback request" contradicted the one silent retry (two attempts). Resolved: one request per attempt, at most two attempts.
- [x] `specs/ai-dictionary/spec.md:2` — "captured exactly" contradicted the word context's surrounding-whitespace trim. Resolved: "as the writer selected or pointed at it, trimmed of surrounding whitespace".
- [x] `specs/ai-dictionary/spec.md:3` — The domain rule for a valid but uncommon spelling was missing: the model could "correct" a word that already fits the sentence. Resolved: the request must keep a fitting selected spelling as the first candidate.
- [x] `specs/ai-dictionary/spec.md:3` + `tasks.md:2.3` — The request forbids a code fence, but the task required a fenced answer to be unreadable, which makes an otherwise valid 4B answer fail twice. Resolved: the request still asks for no fence, the parser reads the first object on a line, and prose with no object is unreadable.

### Language and boundaries (checked, no finding)

- Uses the code's names: book, chapter, paragraph, word, settings, library, Show More Features, Look Up.
- No chapter, book, or library storage leaks into the lookup contract; `settings.json` and the secret name are the same configuration surface Grammar already exposes.
- No capability reaches another's internals: the shared word context is a seam, and the design keeps it to a capture call plus one menu flag.

## Cross-artifact checks

- Proposal capabilities map one-to-one to `specs/ai-dictionary/spec.md` and `specs/dictionary/spec.md`.
- Every requirement has at least one `#### Scenario:`; scenarios state observable behavior.
- Design decisions match the specs: capture before the menu, flat JSONL, main-process parse, one retry, settings fallback.
- Tasks cover every file named in the proposal's impact list and every decision in the design.
- `openspec validate adr-020-ai-dictionary --strict` passes.
- No project code was edited during this review.

## Open blockers

None.

## Implementation Review — 2026-11-15

**Scope:** `git diff HEAD` after implementation (new `neo-ext/ai-dictionary*` and `lib/dictionary-*`, the shared word-context capture, registry wiring, preload, settings, CSS, locales, tests).
**Verdict:** no GRASP or DDD blocker.

### GRASP

- Responsibility stays where the data lives: the capture and window lifecycle are in `ai-dictionary.js`, answer validation in `lib/dictionary-answer.js`, settings/key/session/request in `ai-dictionary-main.js`, and rendering in `ai-dictionary-window.js`. No module takes over offline Dictionary… or Thesaurus… behavior.
- The upstream-file seams are minimal: one capture call plus one Look Up table entry in `word-context.js`, one registry registration and three IPC lines in `main.js`, seven bridge names in `preload.js`, one menu route in `boot.js`, and index/check-seams entries.
- No god module: the largest new file is 315 lines; each file has one reason to change.
- One necessary existing test update: `scripts/menu-registry.test.js` now expects the lexical trio, because the contract changed from two entries to three. No upstream `// ---- … rules ----` test was edited.

### DDD

- Vocabulary follows the code: word, paragraph, book, chapter, settings, library, Show More Features, Look Up.
- The `dictionary` delta keeps the offline capability's ownership; AI Dictionary owns its own entry. No capability reaches into another's storage or internals.
- Settings and the secret are the same device-level configuration surface Grammar already uses; the book and library remain write-free.
- The parser's answer shape and caps are the external contract; no storage or IPC field invented for the manuscript.

### Residual risks accepted

- A 4B can invent a candidate or definition; the prompt forbids it, the offline dictionary stays first, and the window labels the source.
- `npm run lint` still reports pre-existing errors in `app.js` and `main.js`; every changed file passes `oxlint`.

## Code Review — 2026-11-15

**Reviewer:** `code-reviewer` (read-only), then a re-review of the fixes.

- **HIGH, fixed:** script order left `rephrase-context`/`rephrase-reasons` undefined → the AI scripts now load after them and `check-seams.js` enforces it; `getSettings()` now reports a broken settings file; `.fn-text` capture now falls back to the footnote element, with an e2e in the real `.fn-box` shape.
- **MEDIUM, fixed:** the settings tab now treats `res.ok === false` as a failed load and refuses Save; `lib/dictionary-config.js` is loaded so the tab uses the real defaults/secret name; Test connection no longer probes the stored endpoint when a different one is typed, and it withholds the stored key there.
- **LOW, fixed where worth it:** a session opened after the window closed is released at once; a second open says so; `selectedWord`/candidate state are module state; the NONE sentence no longer repeats the selected word in error text.
- **Accepted advisories:** the ghost/scene-break block mapping is a third small copy in the feature controller; returning focus to the chapter body (not the word) matches the other fork tools; two objects on one line and a fenced NONE are outside the one-object-per-line request contract.
- **Tests added after the review:** real-order seam guard, footnote capture, start failure inline, typed endpoint without a key, broken settings file in the tab, backdrop close, key-storage failure, close-during-start session release.

**Verdict:** no remaining code-review blockers.

## Security Review — 2026-11-15

**Reviewer:** `security-reviewer` (narrow pass over the AI files, main/preload seam, and the loopback client). A first dispatch returned `unreviewed` because it could not read the diff; the narrow pass below completed.

**Verdict:** no security blockers.

- **Loopback at request time:** `start()` resolves the endpoint before a session exists, and `llm-client.postChat()` resolves it again before every request. `probe()` does the same, so a typed endpoint cannot carry the key off-box. `validateSettings()` refuses a non-loopback endpoint. Redirects are manual, the final URL is re-checked, and TLS is never relaxed.
- **Stored key binding:** `testConnection` sends the stored key only when the asked endpoint normalizes equal to the configured one; otherwise only a typed key or none. The key is never returned by `getSettings`, never in the renderer, and never logged; `logReason` carries fixed slugs only.
- **IPC:** `run` caps word/context/before/after; `testConnection` now caps the endpoint (200) and key (4,096) before the probe; sessions are sender-owned, single-flight, capped at eight, and expire after 15 minutes.
- **Renderer:** every model string uses `textContent`; no `innerHTML`, `insertAdjacentHTML`, or `eval`. The parser caps words, senses, definitions, synonyms, and examples before the window sees them.
- **Settings corruption:** `settingsLost()` now fails closed when its checker throws, so `getSettings()` reports the failed load and `saveSettings()` refuses rather than writing `dictionary` over a lost file. The tab also refuses a key save when the main process gives no secret name instead of guessing one.
- **Prompt injection:** delimiters are stripped and context is labelled data; a hostile paragraph can still persuade the model to return a wrong definition, which is JSON-parsed and rendered as text, and nothing is written. Accepted as bounded, not preventable.
- **Filesystem / writes:** no renderer path reaches the filesystem; a lookup writes no chapter, notes, `book.json`, `library.json`, snapshot, or History entry. The e2e stub binds `127.0.0.1` and asserts the chapter and metadata are unchanged.
- **Accepted advisories:** the key source is read per request while the endpoint is snapshotted (both loopback; matches Grammar); the shared client resolves `localhost` once for the rule and again for the request (pre-existing DNS-rebinding window, not widened here); the test-connection caps are a local constant, not a settings field.

**Subagent attestation:** completed narrow pass, no blockers. The earlier full-diff dispatch is recorded as unavailable, not as a pass.

## Follow-up Code Review — 2026-11-15

**Reviewer:** `code-reviewer` on the final working tree. **Verdict:** no blockers; approved with advisories.

Fixed after that pass:

- **Session publication race:** a late `aiDictionaryStart` from a closed window no longer publishes its id over the new window's session; the late session is ended and the old one is left alone.
- **Expiry/eviction:** `expiry()` and the eight-session cap now abort a dropped session's controller before removing it.
- **Translation:** the no-close sentence passes `x` to `rephrase-reasons.reasonText`.
- **Replace… with an empty field:** clears a key only when one existed; a book with no key keeps the Grammar/Rewrite fallback.
- **Entry focus:** opening a candidate's entry focuses the word, with Back still in the Tab ring.
- **Word cap:** `ai-dictionary.js` reads `NeoWordForms.MAX_WORD`, with 120 as fallback.
- **Failed capture:** the toast now says the word could not be read, instead of claiming it left the page.

Tests added for the current state: long-paragraph context window, editor fallback after the shared context is spent, second-open message, empty-reply retry, expired session, cleared key with its own secret, Replace… with no existing key, entry focus, and footnote focus return.

Accepted advisories: the menu item can still be offered if capture fails (the registry has no per-feature availability bit; the toast is accurate), the key source is read per request (matches Grammar), and two objects on one line / a fenced `NONE` stay outside the one-object-per-line contract.

## GRASP Verification — 2026-11-15 (final diff)

**Scope:** unstaged + staged (`git diff HEAD`)
**Files changed:** 38
**Findings:** 2

### Problems

- [ ] `neo-ext/ai-dictionary-main.js:10-17` — High coupling / low cohesion: eight direct dependencies and both settings/key policy and lookup/session/menu concerns in one service. Move settings load/save/validate/test and the key fallback into a settings module; leave session and request orchestration here.
- [ ] `neo-ext/word-context.js:1` — God module: 373 lines, over the 350-line threshold; this change adds the AI capture call and ghost gate. Extract the post-resolve feature hook (and the ghost/placeholder gate) into a small shared helper so the context module stays a coordinator.

### Recommendations

- Split AI Dictionary settings/key policy from the request service; the pure `dictionary-config` already owns normalization, so only the read/write/test wiring needs a home.
- Add a post-resolve hook list beside the existing Look Up feature table, so a new lexical tool is a registration rather than another direct `window.Neo…` call.

## DDD Verification — 2026-11-15 (final diff)

**Scope:** unstaged + staged (`git diff HEAD`)
**Files changed:** 38
**Findings:** 0

No DDD violations detected. The change has no domain entities, aggregates, repositories, or domain-layer imports; the manuscript aggregate is read-only, and the answer/prompt/caps live in pure `lib/dictionary-*` modules. The 373-line `word-context` file is shared UI coordination, assessed under GRASP rather than as a domain aggregate.

## TS/JS Review (ts-cop) — 2026-11-15

**Verdict:** no blockers; approved with changes.
**Findings:** 3 MEDIUM, 5 LOW.

- **M1 fixed:** when the captured block is a footnote/blockquote/bare div, `paragraphNodes` has no index for it; `before`/`after` are now empty instead of the chapter's first paragraphs. Test added.
- **M2 fixed:** `getSettings()` now returns `hasOwnKey`; Replace… with an empty field clears only an own `dictionary-key`, so an inherited Grammar/Rewrite key survives. Test added.
- **M3 fixed:** a selection longer than the 40-character candidate cap now returns `limits` immediately instead of a request whose answer must be dropped as unreadable. Test added.
- **LOW fixed:** the native menu registers only when the service initialized; session TTL/eviction refresh on use; `stillHere` compares without case; `setNone()` no longer receives an ignored word argument.
- **LOW accepted:** `compareForm` trims the prompt, so a deliberate leading/trailing blank line is not stored; harmless for a prompt.
- **Also fixed from the manual pass:** `POS` lookups use `Object.hasOwn`, so a model answer with `"pos":"constructor"` cannot become a function-valued part of speech; long paragraphs keep the selected word inside the context window; settings read/check failures fail closed; Shift+Tab from outside the dialog wraps to the last control.

Tests: `npm test` 898 passing; `npm run test:ai-dictionary` 8 passing; changed files pass `oxlint`; seams and version checks pass.
