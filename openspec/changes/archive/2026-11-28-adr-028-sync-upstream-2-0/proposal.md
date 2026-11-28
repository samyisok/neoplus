# Proposal

## Why

The fork's `main` was built on a rewritten copy of upstream `1.6.3` (`e6e4357`,
tree-identical to tag `v1.6.3` but not descended from it). The old merge
`0814eea` made that rewritten commit its second parent, so GitHub reported the
branch as 607 commits ahead and 646 behind, and the real merge base was
`v0.2.0`. Meanwhile upstream shipped **1.6.4, 1.6.5, 1.6.6 and 2.0.0** — 646
commits across 140 files, including the split of `app.js` into `app/*.js` and
the replacement of Show More Features with per-feature Options.

A fork that cannot merge upstream cleanly stops receiving fixes. The fork also
sat on version `1.6.3+fork.27`, so its update machinery would never see the
2.0 line.

## Decision

- Merge `upstream/main` (`7366b41`, "2.0.0") into the fork as a real merge
  commit. The merge base becomes upstream's `2.0.0`, so the next upstream
  release merges normally; the rewritten `1.6.3` copy stays reachable in
  history and is not rewritten.
- Resolve conflicts by rule: **upstream's file wins**, then re-apply every
  `NEO-EXT seam` on top, exactly as `adr-019` did for `1.6.3`.
- Move the seams with the code:
  - `app.js` seams go to `app/core.js` (`DEVICE_LOOK`, `applyDeviceLook`),
    `app/editor.js` (`bookOpened`), `app/shelf.js` (`requestPaint`),
    `app/spellcheck.js` (Look Up menu) and `app/menu.js` (`applyFonts`).
  - `index.html` loads the fork's scripts after `app/startup.js`.
  - The `preload.js` bridge moves before the `window.neo` exposure, because
    upstream's `preload-args` test reads the last exposed object.
  - `main.js` seam 6 targets `featureTemplate(template, featuresState)`.
- Adapt the fork's single gate: NEO 2.0 has per-feature switches and no
  `moreOn()`, so `api.moreFeatures()` answers "on for the desktop, off on
  Pocket". The fork's tools have no entry in upstream's `FEATURES`; they show
  wherever they exist and stay out of Pocket.
- Retire `scripts/simple-neo.test.js`: Simple NEO no longer exists upstream,
  and `scripts/features.test.js` plus `npm run test:options` now cover its
  replacement.
- Set the version to **`2.0.0+fork.27`** (upstream's release plus the highest
  archived ADR number, which this change raises to 28 on archive, so the
  archived form is `2.0.0+fork.28`).

## Consequences

- GitHub's compare reads "0 behind" after the merge. The ahead count still
  counts the rewritten 1.6.3 copy; that is history, not divergence.
- The fork's four ADR-era assumptions about Simple NEO are replaced by one
  documented rule in `AGENTS.md`.
- Upstream 2.0's own lint violations remain (they fail on a pristine
  `upstream/main` too). The fork's files lint clean; no upstream file is
  reformatted to satisfy them.
- No library, book, sidecar, or settings key changes. An existing library
  opens; `library.moreFeatures` is migrated by upstream's `setupFeatures`.
