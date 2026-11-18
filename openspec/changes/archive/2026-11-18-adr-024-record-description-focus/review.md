# Planning Review

Reviewed on 2026-11-18 before implementation.

## GRASP verification

**Findings:** 1 (accepted as an existing pattern, no change)

- [ ] `records.js` will own one more DOM focus helper beside `focusProfile`
      and `focusDetails`. The controller already owns post-render focus for the
      pane; adding `focusDescription` follows that pattern and keeps the
      renderer presentation-only. Moving all three into the renderer is a
      larger refactor, not part of this change.

The new behavior has one owner: `draftRow` reports Enter or blur, `commitDraft`
expands the group and saves, and `focusDescription` focuses the new text.
No duplicated rules and no new domain logic.

## DDD verification

**Findings:** 0

Focus is presentation state, not record state. The record aggregate is
unchanged: no field, stamp, merge rule, or file shape is touched. The
vocabulary stays title/description/group, and the folded-group rule is an
observable UI condition rather than storage. Create Record… continues to use
the same description-focus behavior.

## Scope check

- One modified capability: `story-records`.
- No new test-only or production module; the helper is a few DOM lines.
- Blur-save leaves a record in a collapsed group, as before; only Enter
  expands the target group so the focused description is visible.
- Existing scenarios in “Adding and editing a record” are preserved; 4 new
  scenarios cover Enter, folder heading, blur, and folded group.

## Second-pass review — 2026-11-18

**Findings:** 2 (fixed in the artifacts)

- **The design expanded the requested folder, not the record's folder.** A
  folder deleted between the folder-heading click and the Enter commit sends
  the record to Unsorted; deleting the old folder key would leave it hidden and
  the focus helper with nothing visible. The design and task now use
  `res.record.folderId || 'unsorted'`.
- **“All creation paths” did not cover Create Record… in a folded Unsorted
  group.** That path already focused the description but did not unfold the
  group, so a folded group could hide the focused card. The proposal, modified
  requirement, design, and task 1.3 now require the group to unfold and the
  visibility check.

Also added an explicit Create Record… scenario and tightened the folded-group
e2e to assert the row is visible (`offsetParent !== null`), not merely that the
caret moved somewhere.

## Implementation review — 2026-11-18

**Scope:** implemented working tree (`git diff HEAD`, planning files intent-to-add)
**Reviewers:** `grasp-verify`, `ddd-verify`, `ts-cop`, and `code-reviewer`.

### GRASP

No blocker. `revealCreatedRecord(record, focus)` now owns the one create-and-open
sequence (open row, actual group, save schedule, render, focus) for both draft
and selection creation; `revealCreatedRecord`/`focusDescription` are called
from two paths instead of duplicating the lifecycle. `draftRow` reports Enter
vs blur; no domain rule moved. `records.js` remains large (accepted advisory
from earlier ADRs), but this change adds one helper and one shared create path,
not a new responsibility.

### DDD

No blocker. Focus is presentation state; the record aggregate, save format,
and merge rules are untouched. “Description focus” is the same vocabulary the
existing Create Record… requirement already used, and the actual group key
(`folderId || 'unsorted'`) matches the list's grouping rule.

### ts-cop

Findings fixed:

- **Test gap: folded *folder* key untested** → added a `Folded Folder Focus`
  case that folds `Focus Folder`, clicks its `+`, and asserts expanded/visible/
  focused.
- **Test gap: blur fold state unasserted** → the blur case now collapses
  Unsorted, commits by focusing search, asserts Unsorted stays folded, and
  reads the saved record from `records.json` (it is intentionally not rendered).
- **Test gap: profile focus unasserted** → the profile-created record now asserts
  `neo-record-text` is active after Enter.
- **Tautological `ch` assertion** → removed; both chapter snapshots use
  `book.chapterOrder[0]`.
- **Design used `focusDescription` as the flag name** → corrected to `focusIt`
  in design; AGENTS already used `focusIt`.
- **Duplicated row lookup** → `recordRowById(id)` now owns the escaped selector
  for both `focusDescription` and `focusDetails`.
- **IME Enter** → `draftRow` ignores `isComposing`/keyCode 229 before committing.

Accepted: a blur save still re-renders the list under the pointer, so a click
on an in-list control may be lost even though the record saves. The spec now
promises no focus steal, not that the in-list control acts; fixing the click
would need a deferred render, outside this change.

### code-reviewer

No blocker. Findings fixed:

- **MEDIUM blur wording overclaimed** → the modified requirement now says focus
  stays where the browser placed it and an in-list control replaced by the
  save render need not act; design records the limitation.
- **MEDIUM duplicate create lifecycle** → `revealCreatedRecord` shared by
  `commitDraft` and `openFromSelection`.
- **LOW folded folder test split** → covered by the new `Folded Folder Focus`
  case; folder-focus/blur remain in one scenario but with distinct assertions.
- **LOW silent focus failure** → accepted: every creation path clears the query
  and expands the actual group, so the row is present; `focusDescription`
  intentionally no-ops if a future caller filters it out.
- **LOW IME guard** → added.
- **LOW test noise** → `ch` removed.

**Verdict:** implementation passes the review gate. `npm test` 933 pass,
`npm run test:records` 32 pass, `npm run test:tags` 12 pass, changed files lint
clean, seams pass, and `openspec validate` passes strict.

## Verdict

Planning artifacts are ready for implementation. No blocker; the controller
focus-helper precedent is accepted, and the record aggregate remains untouched.
