# Planning Review

Reviewed on 2026-11-17 against `git diff HEAD` (the change's six planning
files, intent-to-add), before any code was written.

## GRASP verification — 2026-11-17

**Scope:** `git diff HEAD` (adr-022-record-profiles planning artifacts)
**Files changed:** 5
**Findings:** 2 (both resolved in the artifacts below)

### Problems (as first drafted)

- [ ] `neo-ext/records.js` — Low cohesion: the view already holds the pane,
      search, store lifecycle, save chain, folder and tag actions. Adding the
      profile bar, the per-device choice map, membership editing, and
      profile-aware creation to it would make one file own four unrelated
      concerns. Split the rules out.
- [ ] `neo-ext/lib/records-store.js` — Information Expert risk: profile
      identity and merge rules would sit beside folder and tag rules, with
      `records-main.js` free to grow a second copy. Give profiles one owner.

### Resolutions applied

- `neo-ext/lib/record-profiles.js` owns profile identity, limits, active
  reading, membership events, and merge, mirroring `record-tags.js`; the store
  delegates and refuses to load without it (proposal Impact, design Store API).
- `neo-ext/lib/record-profile-choice.js` owns the pure per-device, per-book
  choice map; `neo-ext/records-profiles.js` owns the bar rendering.
  `records.js` keeps state and actions, not rendering or storage rules.
- `records-list.js` keeps grouping, record rows, membership chips, and the
  empty state; `records-search.js` stays matching-only.

No remaining GRASP violations: one capability owns the behavior, records name
profiles by id, the view is the controller, and the new modules are focused
and testable.

## DDD verification — 2026-11-17

**Scope:** `git diff HEAD` (adr-022-record-profiles planning artifacts)
**Files changed:** 5
**Findings:** 2 (both resolved in the artifacts below)

### Problems (as first drafted)

- [ ] `neo-ext/records-store.js` — God class risk: a store that already holds
      records, folders, and tags would also carry profile validation and
      merge, passing well past a single responsibility. Extract the profile
      aggregate language into its own module.
- [ ] `neo-ext/records.js` — Missing aggregate boundary language: a record
      could be given an embedded profile object, so a rename and a membership
      could disagree. Keep membership by id only.

### Resolutions applied

- The profile module is the ubiquitous-language owner for **profile**,
  **membership**, **active**, and **All Records**; the store keeps only the
  array and mutations. Names are domain terms, not `Manager`/`Helper`.
- Memberships are `{ id, at, removedAt }` events naming a profile id, never an
  embedded profile; `recordProfiles` crosses the boundary by id.
- `All Records` is a view state, not a stored entity, so it cannot be renamed,
  deleted, or duplicated; deleted profiles keep a tombstone and their records.
- Storage and device preference stay outside the domain: `records.json` is the
  file boundary, and the per-book choice lives in `record-profile-choice.js`
  with `localStorage`.
- The old `format: 1` file reads as no profiles, and the spec/design state
  that an older build may drop the new fields, rather than inventing a
  migration that rewrites every record.

No remaining DDD violations: vocabulary is consistent across proposal, spec,
design, and tasks; no storage, IPC, or UI detail has leaked into the profile
rules.

## Second-pass review — 2026-11-17

**Scope:** all six artifacts, read from disk after the first pass
**Findings:** 6 (all fixed in the artifacts)

- **Name uniqueness contradicted the merge rule.** The spec said a profile
  SHALL be unique by name, while the design knowingly lets two devices create
  the same name. Fixed: uniqueness is a create/rename rule; a merge keeps both
  identities and a same-name scenario covers it.
- **Deleting the selected profile was unspecified.** Fixed: the spec now says
  deleting the selected profile returns to All Records, including when another
  device deletes it and the store is read; a scenario and a render-time
  re-resolve in the design back it.
- **Find Record… changed the remembered profile silently.** Fixed: the spec
  now says that All Records chosen through Find is remembered like any other
  choice, with a scenario.
- **Bar placement and layout contradicted each other.** The design put the bar
  above the sticky toolbar, which would scroll the filter out of view, and
  then said both “scrolls” and “wraps in at most two rows”. Fixed: the bar is
  the first child of the sticky toolbar, one horizontally scrolling row.
- **Profile tombstones were unbounded.** `MAX_PROFILES` counted active
  profiles but tombstones stayed forever, so the array could grow without a
  validation limit. Fixed: `MAX_PROFILE_ROWS = 2000` bounds one file, the
  active cap remains an add rule, and membership re-add reactivates one event
  instead of appending a row.
- **Process tasks could not run as written.** The review gate named a `fork`
  branch this checkout lacks, the i18n check did not verify the scanner, and
  the version, changelog, and archive steps every prior ADR carries were
  missing. Fixed in `tasks.md`; the chip rename and selected-profile deletion
  cases were added too.

## Implementation review — 2026-11-17

**Scope:** the implemented working tree (`git diff HEAD`, new files intent-to-add)
**Reviewers:** `grasp-verify`, `ddd-verify`, `ts-cop` (subagent), `code-reviewer`
(subagent), plus `npm test`, `npm run test:records`, `npm run test:tags`,
`node neo-ext/check-seams.js`, and `oxlint` on every changed file.

### GRASP

No blocker. Profile identity, validation, caps, and merge live in
`lib/record-profiles.js`; store mutations in `records-store.js`; per-device
choice in `lib/record-profile-choice.js`; bar rendering in
`records-profiles.js`; state/actions in `records.js`; grouped rows and
membership chips in `records-list.js`. No core upstream behavior moved; the
only upstream edits are the marked `index.html` script list and `AGENTS.md`.
The profile work is one capability, not a god change. The new modules are the
indirection that keeps `records.js` from owning profile rules as well as the
pane, save chain, folders, and tags.

### DDD

No blocker. Vocabulary is consistent across proposal, spec, design, code, and
tests: profile, membership, All Records, tombstone, active. Memberships name a
profile by id, never an embedded object; `records-store.js` delegates profile
rules and refuses to load without them; the per-book choice is a local
preference outside the domain and outside the library. `records-store.js` and
`records.js` remain large files (pre-existing), but the new aggregate language
was extracted instead of added to them. Storage detail stays at
`records-main.js` and `records.json`.

### ts-cop

No strict-mode, CSP, boundary, or unused-code blocker. Findings fixed:

- **A1 / merge writes an unreadable file** — `records-store.merge` now
  re-validates the union through `normalizeProfiles` and refuses past
  `MAX_PROFILE_ROWS`; `records-main.writeNow` re-normalizes the merged store
  before writing. Tests cover both.
- **A2 / new strings missing from `neo-ext/locales/en.json`** — every new
  profile string is added there; `scripts/i18n.js` and
  `locales/_template.json` are untouched.
- **A3 / hand-rolled selector escaping** — both places use `CSS.escape`.
- **A4 / dead parameter and lost input** — the profile input records its text
  through `profileTyped`, and the unused `actions` parameter is now used.
- **A5 / no-op rename saved** — renaming to the same trimmed name closes the
  input without a write.
- **A6 / confirm focus** — the delete confirmation focuses Delete, and closing
  it returns focus to the chip.
- **A7 / one-letter names** — the bar global is `NeoProfileBar` and its class
  is `.neo-records-profile-bar`, distinct from `.neo-record-profiles`.
- **A8 / hidden bar rebuild** — the bar renders only while Records is showing.
- **A9 / load order** — pure modules load before their consumers;
  `check-seams.js` now asserts `record-profiles` → `records-store` →
  `records-profiles`.
- **A10 / unhelpful long-name message** — the view names the 200-character cap
  and keeps the input so the writer can shorten it.

Accepted advisories: `mergeProfiles` and `MAX_FUTURE` remain exported for
symmetry even though only the module uses them; `records.js` and
`records-store.js` stay above the 350-line review heuristic because the new
rules were extracted rather than appended. No security reviewer was run: the
diff adds no IPC, preload, filesystem path, secret, network call, or
dependency; names are written with `textContent`, and the choice lives in
`localStorage`.

### code-reviewer

No critical or high finding. The three MEDIUM findings were fixed:

- **Profile row cap dead end** — `addProfile` distinguishes the active cap
  (`'many'`, deleting frees a place) from the tombstone row cap (`'rows'`, an
  honest sentence that does not promise deletion helps). Tombstones are never
  evicted, because an older device could resurrect them.
- **Merged store could be written unreadable** — fixed in both the store and
  `records-main.js`, with store, IPC, and profile-cap tests.
- **Task coverage claimed without tests** — duplicate and reserved names,
  keyboard rename through the edit control, a folder heading's **+** under a
  selected profile, and the no-message fallback are now exercised in
  `scripts/records.e2e.js`.

LOW findings also fixed: a recovered `.bak` read no longer erases the book's
remembered profile; the bar guards a missing store global; the rejected-name
input stays open; a no-op rename no longer writes. The comment overclaim was
corrected.

**Verdict:** implementation passes the review gate. `npm test` 926 pass,
`npm run test:records` 22 pass, `npm run test:tags` 12 pass, seams and changed
files are clean. Repo-wide `npm run lint` still reports pre-existing
`app.js`/`main.js` errors unrelated to this change.

## Verdict

Planning artifacts are ready for implementation. Both reviewers' changes were
folded into `proposal.md`, `design.md`, and `tasks.md` before `/opsx-apply`;
no source code was touched.
