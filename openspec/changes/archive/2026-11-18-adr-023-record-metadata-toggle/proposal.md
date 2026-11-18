# Proposal

## Why

An expanded record in the right pane now stacks its folder selector, profile
chips, and tag chips under the description. After adr-022 a record can carry
several profiles as well as tags, so that metadata regularly takes half the
card. The writer usually opens a record to read or write the description, and
the controls crowd the words. Metadata should be available on demand, not in
the way.

## What Changes

- Hide a record's metadata by default when it is expanded. The card shows its
  title and description only.
- Add one quiet **Details** control with a chevron to every expanded record.
  Choosing it shows the metadata row; choosing it again hides the row.
- The metadata row holds everything that is not title or description: the
  folder selector, the profile chips and **Add profile…**, and the tag chips
  and **+ Tag**.
- Start every record with details hidden. Opening details is for the moment:
  folding the record or restarting NEO forgets it. No setting is stored in the
  library or this device.
- When search matches only a tag, open that record's details automatically so
  the matching tag is visible. A title or description match leaves details
  hidden.
- Keep all existing folder, profile, tag, search, delete, and save behavior
  unchanged once the details row is open.

## Capabilities

### New Capabilities

None. This changes how an existing capability presents and exposes record
metadata.

### Modified Capabilities

- `story-records`: record details are collapsed by default; the folder,
  profile, and tag controls move behind one disclosure; tag search opens the
  disclosure.

## Impact

- `neo-ext/lib/record-details.js` — pure rules for the two view-state sets:
  derive whether one record's details are open, toggle, forget on fold, reset
  for a new search, and clear.
- `neo-ext/records-list.js` — render the Details toggle and the collapsible
  metadata row; keep the description visible.
- `neo-ext/records.js` — hold the view's details state; reset on fold, search,
  view leave, and book switch; auto-open on a tag match.
- `index.html` and `neo-ext/check-seams.js` — load and guard the new pure module
  before `records-list.js`.
- `neo-ext/neo-ext.css` — disclosure button, chevron, and metadata spacing at
  the fork's text size.
- `neo-ext/locales/en.json` — the new disclosure labels.
- `scripts/record-details.test.js` — the pure open/close/tag-match transitions.
- `scripts/records.e2e.js` — existing folder/profile/tag cases must open
  Details first; new cases for hidden-by-default, keyboard toggle, reset on
  fold and view leave, tag-match auto-open, and no persistence.
- No change to `records.json`, profile or tag storage, folders, search
  matching, the manuscript, snapshots, History, or Pocket.
