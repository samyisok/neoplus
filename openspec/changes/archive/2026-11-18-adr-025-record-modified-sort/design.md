# Design

## Context

See `proposal.md` — Why.

`neo-ext/lib/records-store.js` owns record validation, merge, and mutations.
`activeRecords` returns title-sorted records; `records-list.js` builds folder
groups from `recordsInProfile` and preserves that order. Records already carry
field stamps (`titleAt`, `bodyAt`, `folderAt`, `createdAt`) plus tag and profile
event stamps, but no single last-modified reading. The format stays `1`; older
files lack the new field.

## Goals / Non-Goals

**Goals:**

- One hidden timestamp per record, updated by every content or metadata edit.
- Newest-first order inside each folder group and **Unsorted**, without changing
  folder heading order.
- Old records get a sensible derived time without a migration write.
- Two-device merge cannot move a record's time backward.

**Non-Goals:**

- Showing the date in the card.
- Changing stored record order (`activeRecords` keeps its title order for tag
  lookups and folders).
- Reordering folder headings, profiles, or tag chips.
- Sorting by title, folder, tag, or profile.

## Decisions

### `modifiedAt` is a stored number, derived when absent

A record gains `modifiedAt` (epoch ms). `cleanRecord` accepts a stored value but
also takes the maximum of every existing stamp:

```
modifiedAt = max(
  stored modifiedAt,
  titleAt, bodyAt, folderAt, createdAt,
  tag.at, tag.removedAt,
  profile.at, profile.removedAt
)
```

A file without the field therefore reads as the newest thing that ever happened
to the record, which is exactly the old record's effective modification time.
Reading does not write the derived value; the next real edit does.

Alternative considered: compute the time on every render and store nothing.
Rejected: the user asked for a hidden parameter, and a stored value gives the
list one field to compare. The derivation remains the fallback.

### Every record mutation refreshes the time

`newRecord` sets `modifiedAt: now`. The same `now` is assigned by:

- `renameRecord`
- `setBody`
- `moveRecord`
- `addTag` and `removeTag` when they actually add, remove, or reactivate
- `addProfileToRecord` and `removeProfileFromRecord` when they actually change
- `deleteFolder`, which re-homes each of the folder's records

Duplicate tag/profile adds and missing removals return early and do not refresh.
Opening, Details, search, profile selection, highlighting, normalize, and merge
never call a mutation, so they do not refresh.

`deleteRecord` leaves the tombstone's time as it was; a deleted record is not in
any group.

### Merge takes the maximum

`mergeRecord` sets `modifiedAt: Math.max(a.modifiedAt, b.modifiedAt)` in both the
live and tombstone branches, after the field and stamp merge. A stale copy can
carry an older time but cannot reduce the merged value. `cleanRecord` re-derives
the maximum, so a remote tag/profile event with a newer stamp also wins.

### The list sorts groups, not the store

`records-store.activeRecords` and `recordsInProfile` keep their current order.
`records-list.js` sorts each group's records with one comparator exported by the
store:

```
sortByModified(records) = copy sorted by
  modifiedAt descending,
  title locale compare,
  id locale compare
```

Groups are built first, then their `records` array is sorted; the folder heading
order is untouched. Search filters the sorted group, and profile filtering
happens before grouping, so both preserve newest-first order. The renderer never
rewrites the store.

Alternative considered: make `sortStore` itself sort by modification. Rejected:
stored order is used by tag existence scans and folder lookups, and an
alphabetical file is easier to diff; the visible requirement is about groups.

### No UI field

`modifiedAt` never appears in the card, tooltip, title attribute, or Details
row. The existing card, details disclosure, and focus flow are unchanged.

## Risks / Trade-offs

- **A row moves after an edit** → intended: the record is fresh and belongs at
  the top of its group. The list only re-renders after a save/render, not on
  every keystroke.
- **A hidden time is hard to debug** → exported `sortByModified` and store tests
  cover it; the JSON field is readable when needed.
- **Clock skew** → stamps clamp to `now + 60 s` as before; merge uses the
  maximum. A device ahead can win for up to that tolerance, matching every other
  record stamp.
- **Old records reorder on first read** → each gets its newest existing stamp,
  commonly creation, so groups show newest-created first until real edits
  replace that order. This is visible immediately; nothing is written until the
  next save or edit.
- **`modifiedAt` adds bytes to every record** → the existing 4 MB store cap and
  merge rules still apply; the number is small compared with a description.

## Migration Plan

No file rewrite and no format bump. Old records derive their time on read; the
first edit stores the field. Reverting ignores the extra field and keeps all
records; ordering returns to title sort.
