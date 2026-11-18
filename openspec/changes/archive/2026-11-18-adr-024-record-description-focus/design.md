# Design

## Context

See `proposal.md` — Why.

`neo-ext/records-list.js` renders the draft row. Its title input commits through
Enter, blur, or cancels on Esc; both Enter and blur currently call
`actions.commitDraft` with no indication of which happened. `neo-ext/records.js`
adds the record, opens it with `openRows`, and renders. `Create Record…` in
`openFromSelection` already adds the record and schedules focus on its
description, but with its own selector and `preventScroll`. The metadata
disclosure from adr-023 keeps the description visible while details stay hidden.

## Goals / Non-Goals

**Goals:**

- One focus helper for every new-record path.
- Enter focuses the description; blur leaves focus alone.
- A folded group opens when Enter creates into it, so the focused description
  is actually on screen.
- No data or storage change; focus is presentation only.

**Non-Goals:**

- Focusing the description of an existing record.
- Selecting or sizing text.
- Changing the draft, profile, folder, tag, or disclosure behavior.
- Changing Create Record… semantics beyond using the shared focus helper.

## Decisions

### `commitDraft` takes whether Enter committed

`draftRow` records why the draft ended:

```
done(save, byEnter = false)
Enter  -> done(true, true)
Blur   -> done(true, false)
Esc    -> done(false)
```

`actions.commitDraft(title, folderId, focusIt)` receives the flag.
Blur remains a save-only action; the clicked destination keeps focus.

Alternative considered: always focus after any save. Rejected by the user: a
click elsewhere is intentional and stealing focus is worse than a missing
caret.

### One `focusDescription(id)` helper

The helper finds `#side-pane`'s record row by id and focuses `.neo-record-text`
without `preventScroll`, so the new card is brought into view. It is called
after the render that inserts the record:

- `commitDraft` when Enter committed.
- `openFromSelection`'s Create branch, replacing its duplicate selector.
- Both callers delete the **actual** record's group key (`res.record.folderId
  || 'unsorted'`) before rendering, not the requested folder id, so a folder
  deleted mid-draft cannot focus a record still hidden under Unsorted.

Alternative considered: focus the draft input's next sibling before render.
Rejected: the row is rebuilt, so the old node is detached.

### A folded group opens for an Enter-created record

When Enter creates into **Unsorted** or a folder whose group is folded,
`commitDraft` deletes the record's actual group key from `state.collapsed`
before rendering. `openFromSelection` does the same for its Unsorted record.
Without this the record is inserted into a hidden group and the focus helper
has no visible text node to focus. Blur-created records do not change the
group's fold state.

### Focus without scrolling prevention

`focusDescription` uses the browser's normal focus scrolling. A newly created
record may sort below the fold in a long list; the writer asked to start typing,
so bringing it into view is correct. Create Record…'s old `preventScroll` is
dropped when it moves to the helper.

## Risks / Trade-offs

- **Enter steals focus from the title input** → intended; the title is saved
  and the description is the next field.
- **A new record may scroll the list** → intended, and only on creation.
- **Blur-save leaves a record hidden in a collapsed group** → unchanged; the
  writer clicked elsewhere, and the group's fold state is theirs.
- **A blur save re-renders the list under the pointer** → a click on a different
  record or folder control can be lost even though the draft saved. The spec
  promises no focus steal, not that an in-list control acts; fixing the click
  would need a deferred render, outside this change.
- **Focus races the debounced save** → focus changes no text and schedules no
  write; the existing save path is untouched.

## Migration Plan

None. No stored field, format, or API changes. Reverting restores the prior
focus behavior with the same records.
