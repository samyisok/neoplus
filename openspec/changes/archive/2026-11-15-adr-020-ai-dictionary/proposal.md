# Proposal

## Why

NEO's bundled dictionary answers only when a headword or a conservative fallback
form is in WordNet. A writer who misspells a word — common with invented names,
uncommon vocabulary, or a half-remembered spelling — gets "no definition for"
exactly when help matters most, and the offline data has no way to read the
surrounding sentence and choose the reading the writer meant. NEO already talks to
a local model for Rephrase and Grammar, so the same private path can suggest the
nearest words and describe the chosen one.

## What Changes

- Add **AI Dictionary…** to the manuscript's one-word right-click menu and to the
  macOS Look Up popup, beside the existing **Dictionary…** and **Thesaurus…**.
  The offline dictionary stays exactly as it is.
- At menu time the renderer captures the selected word, the paragraph that holds
  it, and the nearest non-empty paragraphs before and after it, with caps. Nothing
  is edited.
- Choosing it opens one window and makes one loopback chat request. The request
  asks the configured model to consider a misspelling, an uncommon word, or a rare
  inflection, and to answer in a stable line-per-sense JSON format: candidate
  spelling, part of speech, definition, synonyms, and an optional example.
- The window lists the closest candidate words first. Choosing a candidate shows
  its senses, grouped by part of speech, each with its definition, synonyms, and
  example. When the model offers exactly one candidate, its definition opens
  directly, with no extra click. An unreadable or empty answer gets one silent
  retry and then a short message with **Try again**.
- Add an **AI Dictionary** tab in Settings with **Endpoint**, **Model**, **API
  key**, **Prompt**, and **Test connection**. The values live in this device's
  `settings.json` under `dictionary`; the key is the encrypted secret
  `dictionary-key`.
- An empty endpoint or model follows **AI Grammar**, which already follows the
  Rewrite settings, so a writer who configured one local model is not asked twice.
  An empty prompt uses the prompt that ships with NEO.
- The lookup is read-only: it writes no chapter, notes page, `book.json`,
  `library.json`, snapshot, or History entry, and it never replaces the selected
  word.

## Capabilities

### New Capabilities

- `ai-dictionary`: one-word lookup through the local model — the menu entry, the
  captured word and story context, the request and answer format, the candidate
  and definition window, and the AI Dictionary settings tab.

### Modified Capabilities

- `dictionary`: Dictionary… and Thesaurus… keep their availability and order
  with the new AI Dictionary… entry between them; the delta makes clear that the
  offline entries do not depend on the new one.

## Impact

- New code: `neo-ext/lib/dictionary-answer.js` (pure answer parser and caps),
  `neo-ext/lib/dictionary-prompt.js` (pure prompt assembly), `neo-ext/lib/
  dictionary-config.js` (pure settings normalization and fallbacks),
  `neo-ext/ai-dictionary.js` (capture, menu item, request orchestration),
  `neo-ext/ai-dictionary-window.js` (candidate list and definition view),
  `neo-ext/ai-dictionary-main.js` (settings, key, session, loopback request),
  `neo-ext/ai-dictionary-settings.js` (the Settings tab).
- Touched fork files: `neo-ext/word-context.js` (capture one word and its
  paragraph, add the Look Up choice), `neo-ext/main.js` (register the menu item
  and IPC), `neo-ext/boot.js` (route the menu action), `index.html` (load the new
  scripts),
  `neo-ext/check-seams.js` (list the new scripts), `preload.js` (the bridge
  methods), `neo-ext/neo-ext.css` (the window and tab styles),
  `neo-ext/lib/rephrase-reasons.js` (two fixed sentences), and
  `neo-ext/locales/en.json` (the new English strings).
- Project records: `AGENTS.md` gains the feature section, `package.json` and the
  root of `package-lock.json` take `+fork.20` at archive time, and the focused
  test script joins `package.json`.
- Reused: `neo-ext/llm-client.js`, `lib/rephrase-endpoint.js`,
  `lib/rephrase-context.js`, `lib/rephrase-reasons.js`, the settings group
  registry, and the shared word context.
- Not touched: the manuscript, `book.json`, `library.json`, snapshots, Darlings,
  History, the bundled WordNet data, or Pocket.

## Non-goals

- Replacing, retuning, or hiding the bundled offline **Dictionary…**.
- Replacing the selected word, inserting a synonym, or making synonyms clickable.
- Multi-word phrases, sentence glosses, translation, etymology, or audio.
- Caching definitions or keeping a lookup history.
- A Simple NEO entry, a Pocket port, or a language other than English.
