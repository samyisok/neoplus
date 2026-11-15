# Planning Review — adr-021-no-cover-prompt

**Date:** 2026-11-15
**Scope:** `openspec/changes/adr-021-no-cover-prompt/` (proposal, `cover-art` spec delta, design, tasks)
**Verdict:** no blockers; 3 findings fixed in the artifacts.

## Findings

- [x] **Spec gap — manual controls assumed full NEO.** File → Cover Art… and the shelf's Paint action are behind Show More Features and absent from Simple NEO. Fixed by scoping the requirement to full NEO with Show More Features on and adding a Simple NEO no-new-prompt bullet.
- [x] **Test-plan risk — byte-for-byte `library.json` and handler order.** The keyless e2e was planned before the keyed cases while removing the `secret:has` handler, and a byte comparison can be disturbed by unrelated saves. Fixed by placing the keyless case after the keyed ones, restoring the handler, and counting `writeLibrary` calls instead.
- [x] **Task ordering — version check before archive.** `check-version` compares against the highest archived ADR, so bumping before archiving ADR-021 would fail. Fixed by archiving first and bumping the version afterward.

## Assumption recorded

The only 1,000-word interruption found in the code is the keyless cover-paint toast in `requestPaint`, which sets `library.coverArtNudged` and writes `library.json`. The abstract shelf cover and background painting already exist; the plan keeps them and removes only that prompt. If the writer meant a different popup, the change needs a code search beyond this path before apply.

No project code was edited during this review.
