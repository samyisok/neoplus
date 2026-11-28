## MODIFIED Requirements

### Requirement: A release is merged, not rebased
The fork SHALL bring an upstream release in with a merge commit that keeps upstream's
history and the fork's own commits.

#### Scenario: Merging v1.6.3
- **WHEN** `v1.6.3` is merged into the fork branch
- **THEN** the merge commit has the upstream tag as one parent and the fork head as the other
- **AND** the fork's earlier commits remain reachable and unrewritten

#### Scenario: Merging v2.0.0 after a rewritten history
- **WHEN** `upstream/main` at `2.0.0` is merged while the fork's `1.6.3` copy is tree-identical but not an ancestor
- **THEN** the merge commit names the real upstream `2.0.0` as one parent and the fork head as the other
- **AND** the merge base becomes upstream `2.0.0`, so the next release merges normally
- **AND** the rewritten `1.6.3` copy stays reachable and is not rewritten

## ADDED Requirements

### Requirement: An upstream file split carries its seams
When upstream splits a file that holds seams, every seam SHALL move to the file that now owns the anchor, and the seam check SHALL assert the new path.

#### Scenario: app.js becomes app/*.js
- **WHEN** upstream splits `app.js` into `app/core.js`, `app/editor.js`, `app/menu.js`, `app/shelf.js` and `app/spellcheck.js`
- **THEN** each `NEO-EXT seam` moves to the file that now holds its anchor
- **AND** `neo-ext/check-seams.js` checks the new path, not the deleted one
- **AND** no upstream function is rewritten to carry fork logic
