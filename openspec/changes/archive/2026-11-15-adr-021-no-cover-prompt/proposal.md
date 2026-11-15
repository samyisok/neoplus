# Proposal

## Why

A story that crosses 1,000 words currently gets a one-time toast telling the
writer to add an API key under File → Cover Art… so NEO can paint a cover. The
shelf already gives every book an automatic abstract cover, and a writer with a
key and automatic painting on does not need the prompt at all. The interruption
arrives mid-sentence and breaks attention; it should be removed.

## What Changes

- Remove the one-time cover-painting toast that `requestPaint` shows when the
  1,000-word mark is crossed and no provider key is saved.
- Remove the `library.coverArtNudged` flag and its library write. Crossing the
  threshold SHALL NOT write `library.json` merely to remember that a prompt was
  shown.
- Keep automatic painting exactly as it is when Cover Art's **paint at 1,000
  words** setting is on and a key is saved: it runs in the background without
  disturbing the page. With no key, or with automatic painting off, nothing is
  shown.
- Keep the automatic abstract shelf cover, File → Cover Art…, the tile's **Paint
  a cover from the text** action, existing painted covers, and exports
  unchanged.
- Remove the now-unused prompt string from the translation template.

## Capabilities

### New Capabilities

- `cover-art`: quiet automatic painting at the thousand-word mark, and the
  manual cover controls that remain available.

### Modified Capabilities

None.

## Impact

- `app.js` — delete the no-key nudge branch in `requestPaint`; leave automatic
  painting and the cover settings alone.
- `locales/_template.json` — the removed prompt disappears when the template is
  regenerated; existing translations of it become unused.
- `scripts/cover-text.e2e.js` — a case proving a keyless 1,000-word request
  shows no prompt, sets no flag, and writes no library state.
- No manuscript, chapter, snapshot, cover image, or existing `library.json`
  field changes; a stale `coverArtNudged` value is simply ignored.
