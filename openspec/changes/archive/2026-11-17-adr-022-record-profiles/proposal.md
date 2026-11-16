# Proposal

## Why

Records are library-wide on purpose (adr-005), so every book shows the same
people, items, and places. Once a library holds several books, that single
list becomes hard to work in: the cast of one novel sits beside the cast of
another, and the writer searches through all of them while writing one book.
Writers need a way to keep the records of a book, a series, or a shared world
apart, and to lend one record to more than one of those groups.

## What Changes

- Add **profiles** to the records store: named groups of records, listed in a
  profile bar above the records search field. **All Records** is always the
  first entry and shows every record, as today.
- A profile filters the records list and its search to the records that
  belong to it. The writer creates, renames, and deletes profiles from the
  bar; deleting a profile never deletes a record.
- A record can belong to **several profiles at once**, so a shared character
  or a series-wide item appears in each relevant profile. An expanded record
  shows its profiles as chips and offers a way to add and remove them,
  separate from its manuscript tags.
- A new record created while a profile is selected is added to that profile.
  With **All Records** selected, a new record belongs to no profile until the
  writer adds it to one.
- Each book remembers, on this device, the profile the writer last chose in
  it. A book opened for the first time starts on **All Records**; a profile
  that no longer exists falls back to **All Records**.
- **Create Record…** from a selection adds the new record to the profile
  currently selected in the open book. **Find Record…** returns to **All
  Records** before searching, so a selected profile cannot hide an existing
  record from the writer.
- Profiles merge across devices by id, with the newest name kept and a
  deletion final; profile memberships merge per profile, so two devices adding
  different profiles to one record both survive. The store keeps
  `records.json` at the library root and its existing format number, adding
  optional `profiles` fields that an older file simply lacks.

## Capabilities

### New Capabilities

None. Profiles extend the library-wide records store; no separate capability
is introduced.

### Modified Capabilities

- `story-records`: record profiles, profile-filtered listing and search,
  profile membership on records, and profile-aware creation from a selection.

## Impact

- `neo-ext/lib/record-profiles.js` — one owner of what a profile and a
  membership are: identity, limits, validation, event merge, and the active
  reading, mirroring `record-tags.js`.
- `neo-ext/lib/records-store.js` — the store-level profile array, profile
  mutation helpers, and membership helpers built on that module; records name
  profiles by id only.
- `neo-ext/lib/record-profile-choice.js` — the per-device, per-book choice
  map as pure parse, prune, read, and remember rules.
- `neo-ext/lib/records-search.js` — unchanged: it keeps matching title,
  description, and tags; the list applies the profile filter before search.
- `neo-ext/records-profiles.js` — the profile bar's rendering and its inline
  create, rename, and delete confirmation.
- `neo-ext/records.js` — profile bar state, actions, profile-aware record
  creation, the per-book selection, and the selection entry points.
- `neo-ext/records-list.js` — profile filtering in the groups, profile chips
  and the add control on an expanded record, and the profile empty state.
- `neo-ext/neo-ext.css` — profile bar and chip styling at the fork's text
  size.
- `neo-ext/api.js` — no new filesystem boundary; the open book's id and the
  library root are already reachable.
- `neo-ext/main.js`, `neo-ext/lib/records-file.js` — unchanged: profiles ride
  inside the existing `records.json`, so reads, writes, merge-on-write, the
  `.bak`, the size cap, iCloud waiting, and both backups already carry them.
- `neo-ext/records-main.js` — re-normalizes the merged store before writing,
  so a merge that would exceed a reader cap fails the save instead of leaving
  a file the next read refuses.
- `scripts/record-profiles.test.js` and
  `scripts/record-profile-choice.test.js` — the pure profile, membership,
  merge, and choice rules; `scripts/records.e2e.js` — the bar, filtering,
  per-book choice, and profile membership in a real launch.
- No chapter, `book.json`, `library.json`, notes page, snapshot, darling, or
  History entry is written. Pocket is unchanged.
