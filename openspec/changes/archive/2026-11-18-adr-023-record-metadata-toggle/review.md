# Planning Review

Reviewed on 2026-11-18 against the untracked/unstaged change artifacts,
before any code was written.

## GRASP verification

**Findings:** 1 (fixed in the artifacts)

- [ ] Initial design put the open/closed sets and their transitions in
      `records.js`, which adr-022 already left oversized. That mixes a new
      responsibility into the pane controller and makes the subtle
      tag-match/closed-transition untestable without Electron.

**Resolution:** `neo-ext/lib/record-details.js` now owns the state rules as
pure functions (`isOpen`, `toggle`, `forget`, `resetSearch`, `clear`).
`records.js` holds one state object and wires it; `records-list.js` renders the
derived state. The module has no DOM, storage, or store knowledge.

No remaining GRASP violation: the renderer owns rendering, the controller owns
actions and lifecycle, the state rules have one owner, and no behavior is
claimed twice. The capability is one focused presentation change, not a god
change, and no upstream file gains logic.

## DDD verification

**Findings:** 1 (fixed in the artifacts)

- [ ] “Details” and “metadata” could read as two features. The spec used both
      without saying that **Details** is the control and the metadata row is
      the folder/profile/tag content hidden behind it.

**Resolution:** the proposal, spec, and design now define the relationship:
one **Details** control reveals the metadata row. The open/closed state is
view state, not part of the records aggregate, and is never written to
`records.json`, `library.json`, or `localStorage`. The record/profile/tag
aggregate language is unchanged.

No remaining DDD violation: the view preference stays outside the domain,
folder/profile/tag identities keep their existing owners, and the spec speaks
in observable behavior rather than fields. Titles and descriptions remain the
record's identity surface; no storage or transport detail leaked into the
requirements.

## Scope check

- One modified capability: `story-records`.
- No new file format, migration, backup rule, or IPC.
- Tag search behavior is the only cross-feature interaction; its precedence
  over “reopening starts hidden” is stated explicitly.
- Existing e2e tests that read metadata will be updated to open Details first;
  the behavior behind the toggle is unchanged.

## Second-pass review — 2026-11-18

**Findings:** 3 (all fixed in the artifacts)

- **Tag auto-open had no exit.** The spec said a tag match opens details, but
  not what happens when the writer closes them while the query stays. A render
  from any other state change would open them again. Added the close-for-this-
  query rule and its scenario; the design's `detailsClosed` set already did it.
- **View-leave reset was design-only.** “For this view only” needs an
  observable rule. The spec now says leaving Records and returning shows
  details hidden, with a scenario and task 2.1.
- **Proposal narrowed tag matches to “only a tag” and omitted test/seam
  impact.** A title+tag match still opens details, and the pure module is a
  new script with its own unit test and check-seam. Both corrected.

Also added the newly created record and a bare metadata-less record to the
e2e task, and kept all 26 prior requirement scenarios intact. The delta now
has 38 scenarios across 5 requirements.

## Implementation review — 2026-11-18

**Scope:** implemented working tree (`git diff HEAD`, new files intent-to-add)
**Reviewers:** `grasp-verify`, `ddd-verify`, `ts-cop`, and `code-reviewer`.

### GRASP

No blocker. `neo-ext/lib/record-details.js` owns the open/close/tag-match
state and is unit-tested; `records-list.js` derives the disclosure and renders
it; `records.js` keeps one state object and wires lifecycle/search/delete
paths. The controller stays large (advisory from adr-022), but no new domain
rule was added to it; `resetSearchDetails` gives the query reset one owner.
No behavior is claimed twice, and no upstream file gained logic.

### DDD

No blocker. **Details** is the control; **metadata** is the folder/profile/tag
row it reveals. The open/closed sets are view state outside the records
aggregate and never reach `records.json`, `library.json`, `book.json`, or
`localStorage`. Record, profile, folder, and tag identities and merge rules are
unchanged.

### ts-cop

Findings fixed:

- **MEDIUM toggle rebuilt the whole list** → `toggleDetails` now updates
  `meta.hidden`, `aria-expanded`, the label, and the chevron in place, so the
  pane does not jump to the top. The design's “one attribute” rationale is
  now true.
- **MEDIUM no-device test compared key names** → the e2e snapshots
  `Object.entries(localStorage)` values.
- **Tag suite drove hidden controls** → `scripts/record-tags.e2e.js` now opens
  Details and filters chips by visibility before every tag interaction.
- **LOW `aria-controls` id from unvalidated record id** → whitespace is
  normalised into the container id.
- **LOW missing-dependency fallback disagreed with fail-closed** → the list
  uses `detailsRules.isOpen` directly; `records.js` already refuses to start
  without the module.
- Accepted: the disclosure remains open if the pane is unpinned/closed without
  switching tabs. The spec enumerates fold, leaving Records, and restart; pane
  close was not added to that list this change.

### code-reviewer

Two HIGHs closed:

- **HIGH `showDetails` helper no-oped on folded rows** → the helper re-finds
  the row after the title click, returns false instead of silently claiming
  success, and throws from every caller when details cannot open. Profile and
  cap cases now genuinely open the disclosure.
- **HIGH tag e2e exercised hidden controls** → fixed with the helper and
  `offsetParent` visibility assertions described above.

Also fixed: the pending tag confirmation is cleared when its details close;
the pure module guards partial state; a unit test covers the explicit re-open
of a closed record; and the title-match assertion no longer hides which
condition held. Accepted: an explicit Details close during a tag search is
remembered for that query (spec), and folding under a search re-opens by the
search rule (spec).

**Verdict:** implementation passes the review gate. `npm test` 933 pass,
`npm run test:records` 28 pass, `npm run test:tags` 12 pass, changed files are
lint clean, seams pass, and the change validates strict.

## Verdict

Planning artifacts are ready for implementation. The pure `record-details`
module and the explicit Details/metadata vocabulary were folded into the
proposal, design, and tasks before `/opsx-apply`.
