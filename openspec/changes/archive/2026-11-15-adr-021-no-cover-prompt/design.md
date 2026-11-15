# Design

## Context

See `proposal.md` for motivation. The current flow is in the `painted covers`
section of `app.js`:

- `PAINT_AT` is 1,000 story words.
- When `updateCounters` sees the count cross that line, it calls `requestPaint`
  unless Cover Art's `auto` setting is off.
- `requestPaint` checks whether a provider key is saved. If not, it sets
  `library.coverArtNudged`, writes `library.json`, and shows an 8-second toast
  inviting the writer to open File → Cover Art….
- With a key, it paints in the background; there is no prompt.
- `covers.js` already draws the abstract shelf cover for every book, so the
  toast is not needed for a book to have a cover.

## Goals / Non-Goals

**Goals:**

- Remove the only 1,000-word interruption without changing when a keyed,
  auto-painting book starts painting.
- Leave the Cover Art settings, manual paint action, abstract covers, and
  painted-cover display untouched.
- Make crossing the mark write nothing to `library.json` when no key is saved.

**Non-Goals:**

- Adding a setting to choose whether the prompt appears. The writer asked for it
  off, and a prompt switch would be a second decision in the middle of writing.
- Turning off background painting for writers who configured a key.
- Removing `coverArtNudged` values already written into existing libraries; the
  field becomes inert.
- Changing the 1,000-word threshold, the cover prompt itself, or how exports
  treat painted covers.

## Decisions

### Delete the nudge branch, not the painting path

In `requestPaint`, replace the no-secret branch with a plain return:

```js
const provider = coverProvider();
if (!(await window.neo.hasSecret(provider))) return;
```

- **Why:** the branch exists only to explain the missing key; the painting path
  below it is the feature the user wants to keep.
- **Alternative rejected:** gate the whole `requestPaint` call on a saved key.
  It moves the key check into `updateCounters`, duplicates provider logic, and
  risks changing the painting path for keyed books.

### Remove the flag rather than keep it dormant

Delete `library.coverArtNudged` and its `writeLibrary` call. Do not migrate or
scrub the field from existing libraries.

- **Why:** nothing else reads it, and writing it at the threshold is exactly the
  side effect the change removes. Ignoring a stale field is harmless.
- **Alternative rejected:** keep the flag but stop showing the toast. It would
  still write `library.json` for no behavior.

### Keep translation cleanup mechanical

After the source string is gone, regenerate `locales/_template.json` so the key
disappears. Existing locale files may still carry a now-unused translation;
`node scripts/i18n.js check` reports it, but no user sees it. Pruning every locale
is optional follow-up, not part of the behavior.

- **Why:** the template is generated from source; touching a dozen translation
  files by hand adds noise without changing what any writer sees.

## Risks / Trade-offs

- **A writer with no key no longer learns that painted covers exist.** → The
  abstract cover still marks the shelf, and File → Cover Art… remains in the menu
  and on the shelf's cover menu. The feature is discoverable without a mid-writing
  interruption.
- **A writer who crosses the mark while a painting is already pending.** → The
  painting path already checks `paintable` and the stale-job rule; removing the
  nudge does not touch them.
- **A stale `coverArtNudged` field in an old library.** → It is ignored. No
  cleanup is needed.
- **A test that expects the toast may fail only in an e2e with no key.** → Add a
  keyless case to `scripts/cover-text.e2e.js`; the existing keyed cases keep
  covering the painting path.

## Migration Plan

No data migration. Existing libraries keep any `coverArtNudged` value, which is
simply no longer read. Rolling back restores the old constant/branch; no files
need repair.

## Open Questions

None. The keyless and keyed paths split cleanly at the existing `hasSecret` check.
