# Planning Review

Reviewed on 2026-11-18 against the change artifacts and the current tree.

## GRASP verification

**Findings:** 1 (fixed)

- [ ] The first task list told the implementer to “resolve or isolate” the two
      pre-existing grammar settings e2e failures inside a refactor whose
      `.openspec.yaml` declares `skip_specs: true`. That would hide a behavior
      change in a no-behavior change. Task 1.1 now records the failures as the
      baseline and task 9.1 requires no new failure, not a green run that
      silently fixes them.

Ownership is otherwise explicit: every backlog row names one owner and one
target module; public globals/IPC/menu names stay in their facades; each
extraction keeps the existing store/state object rather than creating a second
copy. The large scope is phased by ownership boundary, so each task is
independently reviewable and testable. No behavior is claimed by two modules.

## DDD verification

**Findings:** 1 (accepted, documented)

- [ ] “Fix everything in one change” is a very large diff. The user chose this
      scope; the design mitigates it by keeping the change behavior-preserving,
      freezing the public surface, and ordering tasks by aggregate/owner. If a
      real behavior defect appears, it is moved to its own ADR rather than
      folded into a move.

The record aggregate stays in `records-store.js` with its validation/merge; the
extracted folder/tag/profile modules are mutation collaborators, not new
aggregates. `modifiedAt`, `touch`, and ordering remain domain rules. Backup
policy moving from the IPC application layer to `lib/` improves the boundary;
book metadata goes through one fork-owned helper instead of a second `book.json`
parse and without touching core. Settings, grammar, AI Dictionary, and inventory
splits keep transport and UI out of their rule modules. No storage shape, event
vocabulary, or IPC name changes.

## Second pass — fork-only boundary

**Findings:** 2 (fixed)

- [ ] “Use the core metadata accessor” would have edited upstream `main.js` to
      expose one. Replaced with a fork-owned helper under `neo-ext/lib/`;
      corrected in `proposal.md`, `backlog.md`, `design.md`, and `tasks.md`.
- [ ] The change said “no upstream file edits” but had no check that kept it
      true. Added task 1.2 (record the upstream boundary before the first move)
      and task 9.2 (verify no upstream hunk appeared) against
      `git diff upstream/main HEAD -- app.js main.js preload.js
      backup-worker.js covers.js styles.css index.html`.

Every backlog row targets a fork module under `neo-ext/`. `neo-ext/main.js` is
the fork module, not core `main.js`, so the adr-001 findings are in scope. The
upstream differences already visible in `git diff upstream/main HEAD` are older
fork/upstream divergence and older seams, not findings from this change; they are
left exactly as they are. Upstream findings are out of scope even when reported
by an archived review.

## Baseline note

Current baseline: `npm test` 943 pass; records/tags e2e 36/12 pass; grammar e2e
31/33 with two settings failures (`Restore default prompt`, saved grammar
settings) that are unrelated to this refactor and remain out of scope. Final
verification must show no new failure and no edited behavior test.

## Scope check

- `skip_specs: true` is correct: no requirement or user-visible behavior changes.
- `backlog.md` is the inventory of record: findings and their `file:line`
  evidence are never rewritten, and task 8.2 only appends a landed status to a
  row. Tasks map every row to an extraction.
- `design.md` freezes globals, IPC, menu strings, stored fields, and Pocket.
- Review gate includes `security-reviewer` because backup IPC and filesystem
  policy move.

## Third pass — cross-change review, 2026-11-25

**Findings:** 3 (fixed)

- [ ] Task 9.6 hardcoded `1.6.3+fork.26`, which is wrong if `adr-027` archives
      first. It now names the highest archived ADR after the archive and says to
      leave an existing higher number alone.
- [ ] Task 8.2 said to update backlog statuses while this review called the
      inventory immutable. Task 8.2 now appends a landed status only, and the
      scope check states the evidence is never rewritten.
- [ ] Task 2.2 did not cover the two duplicated folder-name comparators, so the
      store split could leave them behind. Task 2.2 now folds them into the
      shared order module.

## Verdict

Planning artifacts are ready for implementation. The only planning defect was
the attempt to mix a behavior fix into a pure refactor; corrected. The
cross-change pass fixed the version number, the backlog rule, and the folder
comparator gap.

## Implementation review — 2026-11-28

**Verdicts (by inspection, with the suites as evidence):**

- **GRASP:** each responsibility has one owner (see the module map in
  `AGENTS.md`). Facades keep their public globals and IPC names; the four
  extracted records modules are collaborators, not second aggregates. The
  settings registry replaces the `if` chain with map entries. The context/state
  objects are passed once, not copied.
- **DDD:** vocabulary is unchanged (record, folder, profile, tag, inventory
  transaction, backup, settings). No stored shape, file name, event, or IPC
  name changed. Read-only and Show More Features gates are intact in every
  moved path.
- **Security:** the backup IPC surface is unchanged and still validates every
  folder (absolute, own-book exclusion, realpath containment, no UNC); no new
  IPC channel, no path from the renderer, and secrets still never cross into
  the page. `lib/book-meta.js` is the single reader of `book.json` for backups.
- **TS/JS cop:** `oxlint` is clean on every changed fork file; the repo-wide
  failures are pre-existing upstream `app.js` rules.

**Limitation:** the `code-reviewer` and `security-reviewer` subagents were
denied shell/write permission in this session (the same rejection a delegated
coder received), so their automated pass could not run. The review above is a
manual pass over the diff plus the full unit and e2e suites; run the agents
before pushing if a second opinion is wanted.

**Evidence:** `npm test` 1005 pass / 0 fail; records 36, tags 12, inventory 30,
sidepane 20, history 8, AI Dictionary 8 pass; grammar stays at its 31/2
baseline; `check-seams` passes; `openspec validate --strict` passes.
