# Design

## Context

See `proposal.md` — Why.

`records.json` is one library-wide file owned by `neo-ext/lib/records-store.js`
(pure validation, merge, folders, tags), read and written through
`neo-ext/records-main.js`, and rendered by `neo-ext/records.js` (view, state,
writes) and `neo-ext/records-list.js` (rows, folders, tags). Search matching is
in `neo-ext/lib/records-search.js`. The file keeps `format: 1`; older NEO
reads it, and unknown fields are dropped if an older build rewrites it.

Folders already group records one level deep, and tags already link records to
manuscript phrases. Profiles are a third axis: a library-wide grouping chosen
by the writer, with one record able to sit in several groups.

## Goals / Non-Goals

**Goals:**

- Add profiles without changing what a record is, what a tag is, or how folders
  work.
- Keep two-device merging honest: concurrent profile membership additions both
  survive, and a removal cannot be revived.
- Keep the choice of profile per book and per device, out of the library.
- Keep the pane, its tab strip, its Esc rules, Simple NEO gating, and Pocket
  behavior untouched.

**Non-Goals:**

- Automatic profile creation from a book or a book's metadata.
- Filtering by profile in manuscript search, the tag eye, Inventory, or
  History.
- Sharing profiles with Pocket.
- A modal profile manager.

## Decisions

### Profiles live in `records.json`, and `format` stays 1

`records.json` gains `profiles` (an array) and each record gains `profiles`
(its memberships). No new file and no format bump.

- **Why not a separate `record-profiles.json`?** A membership and the profile
  it names must merge in one read/write, or a profile can be deleted on one
  device while another writes a membership to it. One file also keeps the
  existing `.bak`, size cap, iCloud wait, merge-on-write, and the daily and
  book backups working with no seam.
- **Why not bump `format` to 2?** An older NEO refuses an unknown format
  outright, which would strand every record on a mixed-version pair of
  devices. Missing `profiles` fields read as empty. The cost is that an older
  build that rewrites the store drops memberships; that is the same accepted
  risk adr-006 took for tags.
- **A merged file must pass the reader.** `records-main.js` re-normalizes the
  merged store before writing and refuses the save when the union would cross
  `MAX_PROFILE_ROWS` or another reader cap. Never drop a profile to fit, and
  never write a `records.json` the next launch would reject.

Alternative considered: store profiles in `library.json`. Rejected: fork
rules forbid plugin data there, and the library file has its own merge policy
that knows nothing about records.

### A profile is a store-level entity; All Records is virtual

`neo-ext/lib/record-profiles.js` owns what a profile and a membership are:
identity, name rules, the caps, active reading, and the event merge. It is the
single owner in the same way `record-tags.js` owns tags, and
`records-store.js` refuses to load without it rather than keep a second copy of
the rules. The store owns the profile array and the mutations.

Shape:

```
profiles: [{ id, name, nameAt, createdAt, deletedAt }]
```

`id` is a UUID-scale opaque string, `name` is trimmed and capped at
`MAX_TITLE` (200), `nameAt` stamps the newest name, `deletedAt` is a final
tombstone. **All Records** is not stored; it is the view's "no filter"
state (`profileId = null`) so it can never be renamed, deleted, or duplicated.

- Name uniqueness is case-insensitive among active profiles, using the same
  `toLocaleLowerCase()` comparison as folders; the reserved name **All
  Records** is refused.
- `MAX_PROFILES = 200` active profiles, an add rule only; adding past it is
  refused, while reading and merging never drop an existing profile to fit.
  Deleted tombstones stay in the file but do not count toward that add rule.
- `MAX_PROFILE_ROWS = 2000` bounds how many profile rows one file may hold,
  tombstones included, so a file cannot grow an unbounded dead-profile list.
  This is a validation cap like `MAX_ITEMS`: a file over it is unreadable as a
  whole, and an add that would cross it is refused before writing.
- Deleting a profile writes `deletedAt` and leaves every membership event in
  place. Its records are untouched and remain in All Records and their other
  profiles. Reusing the name creates a new id, so old memberships cannot leak
  into the new profile.

Alternative considered: reconcile memberships on delete by removing profile
ids from records. Rejected: it rewrites many records for a reversible-looking
action and makes an older copy's merge resurrect the memberships anyway.

### Membership is an event list per record

`record-profiles.js` also owns the membership event list:

```
profiles: [{ id, at, removedAt }]
```

`at` is when the record joined, `removedAt` when it left. This mirrors tags
(`betterTag`) and gives the merge the needed rule: union by profile id, newer
event wins, equal stamps resolve toward removal.

- Active memberships are those with `at` and no `removedAt`, intersected with
  active profiles. A membership naming an unknown or deleted profile stays in
  the file but is hidden and does not count toward the per-record cap.
- Adding a profile the record left earlier reactivates that membership event
  (a new `at`, `removedAt = 0`) rather than adding a second row, so a
  record/profile pair always has at most one event.
- `MAX_PROFILES_PER_RECORD = 50` active memberships; adding past it is
  refused with a sentence, reading never drops one.
- A membership with a bad id or unusable stamps is dropped alone; the record's
  title, body, tags, folder, and other memberships survive.
- Reading does not rewrite the file, so old memberships to a missing profile
  do not cause a write on open.

Alternative considered: `profileIds: []` with one `profilesAt` stamp. Rejected:
two devices adding different profiles to one record would pick one list and
lose the other, and a removal would be undone by any older copy that still
listed the id.

### Store API additions (pure)

`neo-ext/lib/record-profiles.js` exports the profile vocabulary:
`MAX_PROFILES`, `MAX_PROFILE_ROWS`, `MAX_PROFILES_PER_RECORD`, `profileKey`,
`normalizeName`, `cleanProfile`, `activeProfiles`, `findProfile`,
`activeMemberships`, `mergeProfile`, `mergeMemberships`, and
`recordsInProfile`. It never touches folders, titles, tags, or storage.

In `neo-ext/lib/records-store.js`, alongside the folder and tag helpers:

- `empty()` returns `{ format: 1, folders: [], records: [], profiles: [] }`.
- `normalize`/`merge` validate the profile array and every membership through
  the profile module, refuse a profile array over `MAX_PROFILE_ROWS`, merge
  profiles by id, merge membership events per id, and keep memberships whose
  profile is missing.
- `activeProfiles(store)`, `findProfile(store, id)`,
  `recordProfiles(store, record)`, `recordsInProfile(store, idOrNull)`.
- `addProfile(store, name)`, `renameProfile(store, id, name)`,
  `deleteProfile(store, id)`.
- `addProfileToRecord(store, recordId, profileId)`,
  `removeProfileFromRecord(store, recordId, profileId)`.
- `addRecord(store, title, folderId, now, tags, profileIds)` gains the
  optional sixth argument; existing call sites and tests keep working.

Each membership names a profile by id, never an embedded profile object, so
renaming a profile does not rewrite records and the two cannot disagree.

The view applies `recordsInProfile(store, state.profile)` before it groups and
before search, so `records-search.js` keeps matching titles, descriptions, and
tags only. Folder group counts are computed from the filtered set.

### Profile bar and membership UI

`records-profiles.js` renders the bar; `records.js` owns its state and actions
and inserts its element as the first child of the existing sticky
`.neo-records-toolbar`, directly before the search field, so the filter stays
reachable while the list scrolls and no second sticky offset is needed. The
bar module takes the same `el`/`x`/actions shape as `records-list.js`, so the
pane's view keeps one owner of state and the rendering stays replaceable and
readable.

- The bar is one horizontally scrolling row: **All Records** first, then
  active profiles by name, then a **+ Profile** control. It is a
  `role="group"` of buttons with `aria-pressed`; Left/Right move focus between
  entries and Home/End reach the first and last. The selected entry stays
  visible by having the bar scroll it into view on render.
- **+ Profile** opens the same inline name input pattern folders use
  (`folderNameInput`), Enter creates, Esc cancels; a duplicate or reserved
  name shows one sentence in the records status line, not a modal.
- Renaming: double-clicking a profile chip, or activating the small rename
  control that appears on hover or keyboard focus, turns it into an inline
  input. The delete control appears the same way and asks **Delete “name”?**
  with Delete and Cancel in the bar, not a modal; focus returns to the bar
  when the question closes.
- With the selected profile empty, the list shows
  `No records in “name”.` and the usual add controls stay enabled.
- Expanded records gain `div.neo-record-profiles` above the existing tag
  strip: chips for each active profile (a cross removes only that membership,
  no confirmation) and a `<select>` of active profiles the record does not
  already belong to, labelled **Add profile…**. Chips are buttons and the
  `<select>` matches the folder control, so the row works from the keyboard.
- Every new string goes through the fork's `x()` (`NeoExt.x`) and the
  `neo-ext/locales` pattern; no core `app.js` string changes.

### Per-book profile choice lives in this device's `localStorage`

`neo-ext/lib/record-profile-choice.js` holds the pure rules; `records.js`
reads and writes the value at the one place that knows the current book.

Key `neo-record-profiles`, holding a JSON object of `bookId -> profileId`
(`""` or absent meaning All Records). The module:

- `parse(text)` returns `{}` for missing, unreadable, or non-object JSON.
- `prune(map, limit = 1000)` keeps only string book ids, drops the least
  recently remembered entries past the limit, and is applied after every
  `remember`.
- `choiceFor(map, bookId, activeIds)` returns a valid profile id or `null`,
  so a missing, deleted, or unreadable id falls back to All Records without a
  message.
- `remember(map, bookId, profileId)` returns a new map, never mutating the
  parsed one, and re-inserts the key so a newly remembered choice counts as
  recent.

The selected id is re-resolved against `activeProfiles` on every render and
after every store merge, not only when a book opens. A profile deleted in
another NEO while Records is open therefore returns the view to All Records
and updates the remembered choice, exactly as it does on the next visit.

`neo-ext:book-opened` (seam 4) switches the remembered profile.
`api.bookId()` is empty on the shelf, where the view is not reachable; the
bar then uses All Records. A storage failure leaves the view on All Records;
nothing else breaks.

**Why not `book.json`?** Fork rules forbid plugin data in book metadata; it
would also sync a device choice to other devices.

Alternative considered: one library-wide last choice. Rejected by the user's
answer: each book should reopen where its writer left it.

### Selection entry points and profile-aware creation

- `actions.addRecord(folderId)` and the folder heading's **+** add the current
  profile id when one is selected; with All Records, no membership.
- **Create Record…** (`openFromSelection`) uses the same rule: it passes the
  currently selected profile to `addRecord`. The selected profile is read
  before the create, so a profile deleted while the menu was open simply
  yields no membership.
- **Find Record…** calls the profile setter with `null` first, then fills the
  search. Choosing All Records is persisted like any other choice, so the
  book's next visit starts there.

### CSS

All sizes in `neo-ext/neo-ext.css` use `calc(<n>px * var(--ui-text, 1))`.
The profile bar reuses the chip and toolbar palette, stays one row with
horizontal scrolling, and never widens the pane. Existing `--neo-side-w` page
offsets are unaffected.

## Risks / Trade-offs

- **An older NEO rewrite drops profiles and memberships** → accepted, same as
  tags; keeping `format: 1` avoids a hard read failure on mixed versions.
- **A deleted profile's memberships linger in the file** → bounded by the
  `MAX_PROFILE_ROWS` cap and the file's size cap; they are hidden and cannot
  resurrect the profile.
- **Same profile name created on two devices merges into two profiles** →
  allowed by the spec because the profiles have different identities;
  deduping by name would merge unrelated groups. The writer can rename or
  delete one.
- **The bar crowds the narrow pane at large Interface text** → one scrolling
  row, no fixed column count, and the search field keeps the full width below
  it.
- **`recordsInProfile` runs on every render** → it is a filter over the
  in-memory store (max 20 000 items), the same cost as the existing grouping;
  no extra reads or writes.
- **Find switches the writer out of their chosen profile** → that is the
  spec's intent: a search must not be empty because of a filter. The next
  choice is remembered normally.

## Migration Plan

1. Ship store and merge changes first; an existing `records.json` reads as a
   store with no profiles and every record under All Records.
2. Ship the bar and membership UI; the first profile is created only by the
   writer, never automatically.
3. No file migration, no rename, no rewrite on open. Rollback is a code
   revert: extra `profiles` fields are ignored by the reverted build, as they
   are by any older build.
