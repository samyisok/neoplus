# Planning Review

Reviewed on 2026-11-25 against the change artifacts, the existing
`ai-dictionary` spec, and the current AI Dictionary modules.

## GRASP verification

**Findings:** 2 (fixed)

- [ ] A candidate with more than one part of speech (`lead`, noun and verb) had
      no rule for its own row's label, so two implementations could disagree.
      The spec and design now say `base` when the candidate has several parts of
      speech.
- [ ] The forms cache sits in the window, which also renders. That is one object
      owning view state and view output, and the orchestrator was the obvious
      alternative. Kept, because the cache must survive the entry being rebuilt
      (Back to the candidate list and in again) and the entry must paint cached
      forms synchronously during `renderEntry`; an orchestrator-owned cache would
      need a second hand-off into the render. The cache holds no policy beyond
      "already answered in this window", and the key includes the parts of
      speech, so a noun and a verb of the same spelling cannot share a row.

Ownership is otherwise single: the forms prompt and answer parser are pure and
main-process-only; the service owns transport, retries, and fixed reasons; the
window owns the section, its states, and the per-window cache; the orchestrator
owns capture, lifecycle, and stale-answer guards. `onForms` keeps the window
from importing the preload bridge, so rendering still depends on no transport.
No behavior is claimed by two modules, and the definitions path keeps its own
prompt, parser, and latency.

## DDD verification

**Findings:** 2 (1 fixed, 1 accepted)

- [ ] The first draft asked for example sentences "in the story's voice" while
      the forms request deliberately carries no story text. Contradiction
      removed: examples are plain English, and the request's payload is stated
      as word, parts of speech, and first definition only.
- [ ] The spec talks about "the lookup session" and "no second session", which
      is transport vocabulary. Accepted: the proposal freezes the IPC surface and
      the no-new-channel constraint is a compatibility guarantee, not a design
      instruction. It is phrased as a constraint on observable channels, and the
      rest of the requirement describes request content and validation only.

Vocabulary stays inside the capability's existing language: candidate, sense,
part of speech, definition, synonym, example, entry. New nouns are `form`,
`label`, and `base`, each defined by use. No stored shape, file, or event is
introduced, and the three read-only guarantees (no chapter, no `library.json`,
no History) are restated rather than implied. The Forms section is presented as
entry content, not as a separate aggregate, so the capability remains one
boundary.

## Dependency note

`adr-026-ddd-grasp-cleanup` is an active planning change that may split
`ai-dictionary-main.js` into a settings/key module and a lookup service. This
change names responsibilities, not final files, and its forms path is one
self-contained function plus two new pure modules. Whichever change lands first,
the other rebases onto it; task 1.2 keeps `index.html`, `preload.js`, and
`check-seams.js` untouched, so no seam conflict is possible.

## Baseline note

No test baseline is claimed in this change. Task 1.1 records the current
`npm run test:ai-dictionary`, `npm test`, and `check-seams.js` result before the
first code change, and task 9.1 compares against it with no edited behavior
test. The grammar settings e2e failures recorded by adr-026 remain out of scope.

## Scope check

- The delta is `## ADDED Requirements` on the existing `ai-dictionary`
  capability; no `skip_specs`, no new capability path.
- `proposal.md` lists the surface that stays frozen: menu entry, IPC names,
  settings tab, Show More Features gate, Pocket.
- Non-goals are explicit: analytic tenses, translation, etymology, a second
  prompt field, cross-window cache.
- The two user-facing choices (forms plus one use each; forms in the same entry
  from a second request) are settled and reflected in the specs and tasks.

## Second pass — cross-change review, 2026-11-25

**Findings:** 4 (fixed)

- [ ] A forms **Try again** after the lookup window expired would retry the same
      dead session forever. The design and task 6.2a now clear `session`, open a
      new one as the definitions path does, and retry once.
- [ ] The window's existing `onRetryCb` is the definitions retry. Reusing it for
      forms would re-run the definitions request. The design now gives forms its
      own per-key retry callback, apart from `onRetryCb`.
- [ ] `maxTokens: 700` could truncate twelve forms with examples into an
      unreadable answer and a silent retry. Task 4.5 now sets about 1,000.
- [ ] The third ADDED requirement restated read-only and gate guarantees the
      existing `AI Dictionary never writes the book` requirement already owns.
      Replaced with one `MODIFIED` requirement that adds forms to the existing
      bullets and adds the forms scenario, so the invariant has one owner.

## Verdict

Planning artifacts are ready for implementation. Defects corrected before apply:
the multi-part-of-speech base label, the story-voice example contradiction, the
expired-session retry, the shared retry callback, the token budget, and the
duplicated read-only requirement. The cache placement is an accepted, documented
trade-off.

## Implementation review — 2026-11-28

**Verdicts (by inspection, with the suites as evidence):**

- **GRASP:** `lib/dictionary-forms-prompt.js` and `lib/dictionary-forms-answer.js` are pure and main-process-only; `ai-dictionary-main.js` keeps transport and validation; `ai-dictionary-window.js` owns the section, its states, and the per-window cache; `ai-dictionary.js` owns lifecycle, the request, and the one session replacement. The forms retry is its own callback, never the definitions retry. No behavior has two owners.
- **DDD:** vocabulary stays candidate, sense, form, label, base. No stored shape, IPC channel, menu item, setting, or gate changes. The read-only and Show More Features guarantees are restated in the synced `ai-dictionary` spec.
- **Security:** no new channel; the loopback endpoint rule, key resolution, and timeout are reused; the forms payload carries word, parts of speech, and first definition only, never story text; logs carry fixed reasons and no payload.

**Spot check (real model, qwen3.5-4b):** `fell` gave fall/fell/fallen with examples; `however` gave base only; `species` initially produced the invented plural `specieses`, the prompt gained an invariant-plural rule, and the model's JSON-wrapped `NONE` is now read as "no further forms"; `sneak` gave `sneaked` but not `snuck` (model recall gap, not a fabricated form).

**Evidence:** unit 1035/0; AI Dictionary 11/11; `test:dictionary` 12/1 pre-existing (menu order predates adr-020); `check-seams` and oxlint pass.

## ts-cop review — 2026-11-28

**Scope:** commit `f78f4af` and the forms-view extraction · **Verdict:** blocker + 3 advisories + 2 nits, all fixed

- [x] **Blocker — keyboard trap after a Forms retry.** A repaint detached the retry button but left it in the Tab ring; Tab could land on a node that cannot take focus. The forms view now drops the previous retry from the ring before repainting, and a view test drives two failures and asserts Tab reaches the fresh button.
- [x] **Busy race.** One session, one request at a time: a candidate picked while another forms request ran reported a false failure. The orchestrator now tracks the in-flight key, ignores a duplicate, and queues the latest candidate; an e2e case picks a second candidate mid-request and asserts no error card.
- [x] **Late answer discarded.** A forms answer arriving after Back is cached even when its section is gone; re-entering the candidate paints from the cache.
- [x] **Expired-session leak.** The dead session is ended before the replacement is opened, instead of waiting for the TTL or the eight-session eviction.
- [x] **Reason wording.** A session or endpoint failure now shows the shared reason sentence, not the generic “could not be loaded”.
- [x] **`NONE.` / `none!`** count as no further forms; **a 300-character example** is cut at a word boundary.

**Verified:** unit 1038/0; AI Dictionary e2e 12/12; view tests 18/18; check-seams and oxlint pass.
