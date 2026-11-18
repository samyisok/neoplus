# Proposal

## Why

Creating a record starts with its title. After Enter, the new record opens but
focus is left on the removed title input, so the writer has to find the card
and click its description before writing anything. The whole point of a record
is the description; the flow should land the caret there.

## What Changes

- Pressing Enter in a new record's title input SHALL create the record, open it,
  make its group visible if folded, and put the caret in its description. This
  applies to the shelf's **+ Record** and a folder heading's **+**.
- **Create Record…** from a manuscript selection keeps its existing behavior:
  the new record is created, opened, its group is unfolded if needed, and its
  description focused.
- Clicking away from the title input still saves the record but SHALL NOT move
  focus; the writer clicked somewhere for a reason.
- Esc still discards the draft, and a blank title still creates no record.
- The description is focused with details hidden, exactly as a newly opened
  record now starts.

## Capabilities

### New Capabilities

None. This continues the record creation and editing flow.

### Modified Capabilities

- `story-records`: Enter on a draft title focuses the new record's description;
  blur saves without stealing focus; a folded group opens so the new record is
  visible.

## Impact

- `neo-ext/records-list.js` — pass whether the title was committed with Enter
  or blur.
- `neo-ext/records.js` — focus the new description after an Enter commit,
  unfold its group, and reuse one focus helper for selection-created records.
- `scripts/records.e2e.js` — Enter focus, folder-heading focus, blur keeps
  focus, collapsed group opens, and no extra record/book write.
- No change to `records.json`, profiles, tags, folders, the metadata
  disclosure, the manuscript, snapshots, History, or Pocket.
