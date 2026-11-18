# Design

## Context

See `proposal.md` — Why.

`neo-ext/records-list.js` renders every record row. An expanded row currently
puts the plain-text description, the folder `<select>`, the profile strip, and
the tag strip into `.neo-record-body`. `neo-ext/records.js` owns `state`, its
actions, and the search query; `state.openRows` holds which records are
unfolded. Search matching comes from `records-search.js`; a record opens when
the title or description matched, or when a tag matched. No metadata has its
own state today.

## Goals / Non-Goals

**Goals:**

- One disclosure per expanded record, hidden by default, with the title and
  description still immediately usable.
- Keep the existing controls and their behavior exactly once details are open.
- Make the disclosure ephemeral: no `records.json`, `library.json`,
  `localStorage`, or new API.
- Make a tag search reveal the tag it matched.

**Non-Goals:**

- Hiding or moving the description, title, rename, or delete controls.
- A global “show metadata” preference.
- Collapsing other records when one record's details open.
- Changing profile filtering, tag search matching, or record storage.

## Decisions

### One disclosure button in the record body

After the description, render a `button.neo-record-details` with the visible
text **Details**, a decorative chevron, `aria-expanded`, and
`aria-controls` naming the metadata container. The container
`div.neo-record-meta` is always rendered but gets the `hidden` attribute when
collapsed.

- **Why `hidden` rather than CSS-only hiding:** `display: none` removes the
  controls from the tab order and the accessibility tree, which is what the
  spec requires. A class that only sets opacity or height would leave the
  folder select and chips focusable.
- **Why always render the container:** `aria-controls` has a stable target,
  and toggling is one attribute rather than rebuilding the row.
- The button is always shown on an expanded record, even when the record has
  no metadata, because the metadata row is also where folder, profile, and tag
  controls are added.
- Alternatives considered: a chevron alone (ambiguous, poor accessible name);
  a per-group toggle for folder, profiles, and tags (three controls for one
  small pane); an accordion that closes other records (the writer can compare
  two open records; closing them is surprising).

### Ephemeral state, split into explicit opens and explicit closes

`neo-ext/lib/record-details.js` owns the rules as pure functions. `records.js`
holds one state object (`{ open: Set, closed: Set }`) and passes it to the
renderer; nothing is DOM- or storage-aware.

```
isOpen(state, id, tagMatched)  // explicit open, or tag match not explicitly closed
toggle(state, id, currentlyOpen)
forget(state, id)              // both sets, on fold
resetSearch(state)             // clear `closed` when the query changes
clear(state)                   // both sets, on view leave or book switch
```

The row computes:

```
detailsOpen(rec) =
  isOpen(state.details, rec.id, tagMatched)
```

`actions.toggleDetails(id, currentlyOpen)` moves the id between the sets:
opening adds to `open` and removes from `closed`; closing does the reverse.
The tag-match auto-open does not write either set.

- Folding a record forgets both sets for that id, so reopening starts hidden;
  if a tag search is still matching it, the search rule opens it again.
- Clearing or changing the search calls `resetSearch`, so a new search can
  auto-open the same record again.
- Leaving Records (`setView` to Notes) calls `clear`; the view session ends.
  A book switch also clears.
- No `localStorage` key and no store write: the sets are ordinary view state
  and vanish on reload.
- **Why a module:** the open/closed interaction is the subtle part of this
  feature, and adr-022 already left `records.js` too large. Pure rules keep
  the controller to wiring and let the transitions be unit-tested without
  Electron.
- **Why the two sets:** a tag search must open the row, but the writer must
  still be able to close it. A single “open” boolean would reopen it on the
  next render from the search condition.

### Tag search opens the disclosure; title and description do not

`recordRow` already knows `search.matches(rec, q)`. When `matches.tags` is
true, include the auto-open condition above. When only title or description
matched, leave details hidden. The tag strip is inside the metadata container,
so the auto-opened row shows the matching chip.

### CSS

The Details control is quiet: muted 11 px text at the fork's `--ui-text`
scale, a small chevron, no border, accent on hover/focus. The metadata
container keeps the existing select, profile, and tag spacing; only its top
margin is added. The description keeps its current padding and edit surface.
No page offset or pane width changes.

## Risks / Trade-offs

- **The folder is no longer visible at a glance** → accepted: the user chose
  title and description only. The folder still controls placement and remains
  one click away; folder headings also show where a record lives when the
  list is grouped.
- **A tag match opens details that the writer did not ask for** → required by
  the spec so the match is visible; the writer can close it, and the close is
  remembered for that search.
- **Two sets are easy to desynchronise** → both are cleared together on fold,
  view leave, and book switch; the toggle is the only mutator and derives its
  next state from the row's current state.
- **The toggle could be mistaken for a save/edit control** → it changes no
  record and writes nothing; text and the chevron only change the disclosure.
- **Existing e2e helpers reach metadata immediately after opening a row** →
  tests must open Details first; this is a test update, not a behavior change.

## Migration Plan

No data migration and no rollback file changes. Ship the UI and state; an
older build ignores nothing because no persisted field was added. Reverting
restores the always-visible metadata layout with the same stored records.
