# Planning Review

Reviewed on 2026-11-18 before implementation.

## GRASP verification

**Findings:** 1 (accepted, pre-existing)

- [ ] `neo-ext/lib/records-store.js` is already the largest domain file and
      gains one field, eight mutation updates, a legacy derivation, merge, and
      a comparator. The information belongs there because the store owns every
      record stamp and mutation, but the file remains above the review
      heuristic. Extracting record mutation/merge into a sibling module is a
      future refactor, not this change.

The new responsibilities are correctly placed: the store owns timestamp
derivation, mutation refresh, merge, and comparison; the renderer only sorts
each group; no view or storage rule leaks into the other. Creator, controller,
indirection, and protected-variations checks pass. No behavior is claimed twice.

## DDD verification

**Findings:** 0

`modifiedAt` is a record value with one derivation rule, one mutation rule, and
one merge rule, all inside the aggregate. It is not anemic: reading it requires
the record's own event stamps, and every mutation owns its refresh. `sortByModified`
is a pure ordering of the aggregate's records, not a new aggregate. The term
matches the user's “modified” and the existing `*At` stamp vocabulary.

No cross-aggregate reference, repository dependency, infrastructure leak, or
storage/UI detail was added to the domain. The field is hidden, optional for old
files, and never shown in the card.

## Scope check

- One capability modified: `story-records`.
- Two added requirements: hidden last-modified time; newest-first groups.
- Added a render-timing rule: description typing does not reorder rows under
  the caret; ordering updates on the next render.
- Folder headings, profiles, tags, Details, focus, manuscript, backups, and
  Pocket are unchanged.
- Existing title-sorted `activeRecords` remains for tag/folder lookups; only
  group rendering sorts by modification.

## Second-pass review — 2026-11-18

**Findings:** 1 (fixed)

- **“New record is on top” contradicted the tie rule.** A record created in
  the same millisecond as another has equal `modifiedAt`; title order then
  decides, so “first” was not guaranteed. The requirement and scenario now say
  the new record is first when its time is newer; equal times fall back to
  title. The e2e task uses distinct timestamps and pushes equal-time coverage to
  the pure comparator.

## Implementation review — 2026-11-18

**Scope:** implemented working tree (`git diff HEAD`, planning files intent-to-add)
**Reviewers:** `grasp-verify`, `ddd-verify`, `ts-cop`, and `code-reviewer`.

### GRASP

No blocker. The store owns timestamp derivation, mutation refresh, merge, and
the comparator; the renderer only sorts each group. The advisory that
`records-store.js` is already large is accepted. No behavior duplicated; the
store remains title-ordered for tag/folder scans while the view uses one
newest-first comparator.

### DDD

No blocker. `modifiedAt` is a record value with one derivation, mutation, and
merge rule inside the aggregate; `sortByModified` is a pure ordering. The field
is hidden, optional for old files, and never reaches the DOM. No storage or UI
detail leaked into the domain.

### ts-cop

- **MEDIUM no-op rename refreshed the time** → `renameRecord` now returns
  unchanged when the cleaned title equals the current one, before touching
  `titleAt`/`modifiedAt`.
- **MEDIUM no-op move/body refreshed the time** → `moveRecord` and `setBody`
  now return unchanged when the target/text is identical.
- **MEDIUM no-op tests missing** → unit cases now cover same title, same body,
  same folder, missing tag/profile removals, and a stored time newer than every
  stamp.
- Accepted LOW: the folder-order e2e depends on the previous test's folder; the
  suite is deliberately sequential.

### code-reviewer

- **MEDIUM “viewing does not refresh” untested** → the hidden-field e2e now
  opens Details and searches, waits past the save debounce, and compares the
  stored time; the profile-order e2e compares before/after profile selection and
  search.
- **MEDIUM design migration note was false** → design now says an old library
  reorders on first read to each record's newest existing stamp (commonly
  creation), visibly, with no write until save/edit. The changelog entry calls
  out the first-open reorder.
- **LOW hidden-date assertion too weak** → e2e now rejects a formatted year or
  month in the card text and in `title`/`aria-label` attributes.
- **LOW comparator id leg, missing removals, zero stamps untested** → all three
  added to `scripts/record-modified.test.js`.
- Accepted: the three title comparators could share a helper; optional, outside
  this change.

**Verdict:** implementation passes the review gate. `npm test` 942 pass,
`npm run test:records` 36 pass, `npm run test:tags` 12 pass, changed files lint
clean, seams pass, and the change validates strict.

## Verdict

Planning artifacts are ready for implementation. The store-file size advisory
is accepted; timestamp ownership, merge, and group-only ordering are explicit.
