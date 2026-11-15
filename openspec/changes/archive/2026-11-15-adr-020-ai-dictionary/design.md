# Design

## Context

See `proposal.md` for motivation and `specs/ai-dictionary/spec.md` for the
behavior contract.

NEO already has the pieces this feature needs:

- `neo-ext/word-context.js` resolves one word at right-click time and captures
  the selection range, the block, and the neighbouring paragraphs for Rephrase
  and Grammar. The native menu is built later in the main process, so anything
  the menu action needs must be captured before the menu opens.
- `neo-ext/lib/menu-registry.js` orders the native lexical items, and
  `neo-ext/main.js` builds the menu from the registry plus the phrase providers.
- `neo-ext/grammar-main.js` is the closest service: it snapshots endpoint, model,
  and prompt per window, reads the key per request, and calls
  `neo-ext/llm-client.js` with a 90-second timeout.
- `neo-ext/grammar-settings.js` is the closest settings group: its own tab, own
  secret, and endpoint/model fallback to Rewrite.
- `neo-ext/dictionary-window.js` and `neo-ext/thesaurus-window.js` establish the
  fork's dialog pattern: `modal-backdrop`, text nodes only, Esc, Tab trap, focus
  return, and refusal over another dialog.

There is no existing module that turns a one-word selection into context and a
model call, and the existing offline dictionary has no synonyms and cannot guess
a spelling. AI Dictionary is therefore a new sibling module, not a rewrite of
`dictionary.js`.

## Goals / Non-Goals

**Goals:**

- Make a misspelled or unknown word answerable from the sentence it sits in,
  through the same loopback-only, per-device settings path Rephrase and Grammar
  use.
- Keep the feature isolated: new files under `neo-ext/`, the smallest possible
  extension to the shared word context, no core edits, no book writes.
- Leave the offline Dictionary… and Thesaurus… untouched and in their places.

**Non-Goals:**

- Teaching the bundled dictionary new words or replacing WordNet.
- Making the definition an editing surface: no replacement, no clickable
  synonyms, no History entry.
- A general dictionary cache, offline fallback, or multi-word phrase lookup.

## Decisions

### Capture in the shared word context, not at menu-click time

The shared word context resolves one word first, then calls
`NeoAiDictionary.capture(word, range)` from `neo-ext/ai-dictionary.js`. The
capture stores the word, its block text, and the neighbouring paragraphs.

- **Why:** the native menu action arrives after the menu closes, and the
  selection can move or disappear in between. Rephrase and Grammar already solve
  this by capturing first; reusing the path keeps one definition of "what was
  selected".
- **Why after resolution rather than beside the phrase captures:** AI Dictionary
  also works for a pointer-only right-click with no selection, where
  `selectionFull` is null. The resolved range is the one place both cases meet.
- **Alternative rejected:** re-reading the live selection when the action
  arrives. It loses the macOS Look Up path, where the menu is built inside the
  popup and the selection context is spent before the choice returns.

The main-process menu item is registered in `lib/menu-registry.js` at order 15.
The registry already receives a word only when the shared context allowed it, so
English and Show More Features need no second flag and `word-context-main.js` and
`preload.js` keep their existing word/phrase payloads. `boot.js` routes
`ai-dictionary-open` to the new module.

### One flat JSON line per sense

Ask for one JSON object per line:

```
{"word":"receive","pos":"verb","definition":"To take into one's possession.","synonyms":["accept","get"],"example":"She received the letter."}
```

- **Why:** a 4B model handles a flat line far better than nested candidate and
  sense arrays, and a bad line can be dropped without losing the rest. This is
  the shape Grammar already uses and the project has learned to parse.
- **Alternative rejected:** one nested `{candidates:[{senses:[…]}]}` object. One
  missing bracket loses the whole answer.
- **Alternative rejected:** prose with headings. Unstable between runs and
  impossible to validate.

The parser groups lines by case-insensitive `word`, keeps first-appearance
order, and caps at five candidates and four senses each. A duplicate line for the
same word and part of speech is kept only once. Unknown `pos` and missing
definitions drop the line, not the answer. It reads the first `{…}` object on a
line, so a model that wraps its answer in a code fence is still understood;
prose with no object at all is unreadable.

Parsing runs in the main process, next to the request. The renderer receives only
validated candidates, so the raw answer never crosses the bridge, the retry policy
lives in one place, and the window has nothing to parse.

- **Why:** one module owns "is this answer usable", and the retry can re-request
  without a second IPC round trip.
- **Alternative rejected:** parsing in the renderer. It would send raw model text
  across the bridge and split the retry rule between two processes.

The request asks for at most five candidates and a short definition per sense.
`maxTokens` is 1,200, `temperature` 0, and the shared client's 2 MB answer cap
still applies.

### Retry only when the answer is unusable

One silent retry follows an unreadable answer or an answer with no usable line.
`NONE` is a valid answer and is shown without a retry; the writer can press Try
again after editing the prompt. This mirrors Grammar's "one retry, then a
focused Try again button" and avoids paying twice for a deliberate `NONE`.

### Session snapshot and key order

`ai-dictionary-start` snapshots endpoint, model, and the resolved system prompt
for the window, exactly as Grammar does. The key is read per request. Sessions
live 15 minutes, at most eight are kept, and one request runs at a time.

Settings resolution is a chain:

1. `settings.dictionary.endpoint` / `.model`, when non-empty;
2. the resolved AI Grammar value, which itself falls back to Rewrite;
3. the built-in loopback defaults.

The key chain is `dictionary-key`; then the key Grammar uses (`grammar-key`,
unless Grammar cleared it, in which case nothing); then `rephrase-key`. A cleared
dictionary key (`dictionary.keyCleared`) stops the chain.

- **Why:** a writer with one local model should not configure it four times, and
  the user explicitly asked for the grammar/rephrase model as the default.
- **Alternative rejected:** a separate mandatory endpoint and model. It makes the
  feature inert until configured and contradicts the default the request named.

### Two views in one dialog

The window has a candidate view and an entry view. The candidate view lists each
word with a one-line preview of its first definition. The entry view groups the
senses under their part of speech, shows definitions, synonyms, and examples, and
offers **All words** back to the list. With exactly one candidate the entry view
is rendered immediately.

- **Why:** the request describes both steps; keeping them in one dialog avoids a
  second modal, a second focus return, and a back stack across windows.
- **Alternative rejected:** a separate definition window opened from the
  candidate window. It doubles the focus and Esc handling for no gain.

The title names the selected word. All model output goes through `textContent`.
The dialog reuses the existing backdrop/modal CSS layers (`z-index: 9500`), the
`--ui-text` multiplier, and the `neo-ext-*` class prefix.

### Read-only by construction

The renderer module never holds a writable range after capture, and the window
never receives one. There is no `execCommand`, no History recorder, and no IPC
that writes a book file. The only side effect is `settings.json` when the writer
saves the tab.

- **Why:** a lookup cannot damage a manuscript if no code path can replace text.

### Failure reasons stay fixed

The service returns fixed reason codes, and the window and settings tab map them
through `lib/rephrase-reasons.js`, extended with `unreadable` ("the answer could
not be read"), `noclose` ("no close word was found"), and `word` ("that word is
no longer on the page"). Logs carry the reason only.

## Risks / Trade-offs

- **A small model may invent a candidate or a definition.** → The prompt forbids
  invented candidates, the menu keeps the offline Dictionary… first, the window
  names the source as AI Dictionary, and the request travels only to the writer's
  own configured model. The feature is presented as a suggestion, not an
  authority.
- **Latency on a laptop.** → A loading line is focused immediately, the window can
  be closed at any time, the request is aborted on close or switch-off, and the
  timeout is 90 seconds rather than the client's 30.
- **A misspelled word may be a deliberate invented name.** → The prompt is told to
  keep a name that fits the story's context and to prefer the selected spelling
  when it is already a word; the candidate list lets the writer ignore the
  suggestion.
- **Two settings tabs may disagree about the model.** → The tab shows the inherited
  value as a placeholder, and resolution happens at request time, so changing AI
  Grammar later reaches AI Dictionary unless the writer pinned its own value.
- **The shared word context gains another caller.** → The capture is guarded and
  failing it only removes the AI Dictionary item; it cannot take Dictionary… or
  Thesaurus… down.
- **Answer caps could hide a useful sense.** → Five candidates and four senses
  match a one-word lookup; a writer who needs more can look the corrected word up
  in the offline dictionary or the thesaurus.

## Migration Plan

No data migration. The feature adds a new settings block and a new secret; both
are absent on first run and resolve through the fallbacks. Removing the feature
would leave those two entries unused, not broken.

## Open Questions

None. The candidate and sense caps, the one-retry rule, and the settings fallback
chain are decided above and covered by the spec.
