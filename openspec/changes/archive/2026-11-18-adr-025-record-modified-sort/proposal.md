# Proposal

## Why

Records are grouped by folder but sorted by title, so the character or item the
writer just touched can sit far down its group. The writer works on a few
records in a session and wants the freshest ones at hand. A hidden last-modified
time lets the list put recent work first without adding another field to the
card.

## What Changes

- Each record SHALL carry a hidden `modifiedAt` timestamp (epoch milliseconds)
  that is not shown in the Records UI.
- Creating a record, or changing its title, description, folder, tags, or
  profiles SHALL update `modifiedAt`. Opening, folding, searching, choosing
  Details, and viewing SHALL NOT.
- A record from before this field SHALL derive its time from the newest stamp it
  already has (title, description, folder, tag events, profile events, or
  creation), falling back to creation.
- Inside each folder group and **Unsorted**, records SHALL be listed from newest
  `modifiedAt` to oldest; equal times SHALL fall back to title. Folder headings
  keep their alphabetical order.
- Search and profile filtering SHALL preserve that order within the groups they
  show.
- Merging two stores SHALL keep the newest `modifiedAt`; a remote edit cannot
  move a record backward in time.
- `records.json` keeps its existing format and optional field style; the time is
  hidden data, not a new card control.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `story-records`: records carry a hidden last-modified time, and groups list
  newest-modified first.

## Impact

- `neo-ext/lib/records-store.js` — `modifiedAt` on the record, updates in every
  mutation, fallback derivation on read, merge by maximum, and a
  newest-first comparator.
- `neo-ext/records-list.js` — sort each folder group and **Unsorted** by the
  comparator before rendering.
- `scripts/records-store.test.js` / `scripts/record-modified.test.js` — timestamp
  updates, fallback, merge, and sort order.
- `scripts/records.e2e.js` — newest-first order inside a group and after an edit.
- No change to the card layout, profiles, tags, folders, details disclosure,
  focus flow, manuscript, snapshots, History, backups, or Pocket.
