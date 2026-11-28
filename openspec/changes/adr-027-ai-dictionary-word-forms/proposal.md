# Proposal

## Why

AI Dictionary answers what a word means, but not how the word changes. A writer
checking “fell” in a sentence gets the verb’s sense and synonyms, then leaves NEO
to find that the word belongs to `fall — fell — fallen`, or that “sneak” has both
“sneaked” and “snuck”. The local model is already configured for that lookup; it
can supply the word’s forms and one use of each in the same window.

## What Changes

- The AI Dictionary entry SHALL gain a **Forms** section for the candidate on
  screen: the base form and its inflections, labelled by grammar, each with one
  short example sentence in plain English. Verbs show base, third-person
  singular, past, past participle and present participle; nouns show singular
  and plural; adjectives and adverbs show positive, comparative and superlative
  where they exist.
- Forms SHALL arrive from one extra local request made after the definitions,
  for the candidate being viewed. The definitions answer, its prompt, and its
  latency SHALL be unchanged.
- With several candidates the writer still chooses one first; forms belong to
  the chosen candidate’s word and part of speech.
- The Forms section SHALL show its own loading, failure and **Try again** states,
  so a failed forms request leaves the definitions readable.
- Revisiting a candidate that already loaded forms in the same window SHALL NOT
  ask again.
- Forms are display-only: choosing one inserts nothing and starts no lookup.
- Every form, label, and example SHALL be rendered as plain text and SHALL never
  reach the manuscript, `book.json`, `library.json`, History, or a snapshot.
- No new menu item, IPC channel, setting, or Pocket surface is introduced. The
  existing lookup session carries the forms request.

**Non-goals:**

- Multi-word tense phrases (`will fall`, `has fallen`, `was falling`) are not a
  word form in this change. The Forms section lists the word’s own inflections,
  and each example shows one in use.
- No translation, etymology, pronunciation, or collocations.
- No new AI Dictionary setting. The writer’s stored AI Dictionary prompt keeps
  governing definitions; forms use NEO’s own prompt so a prompt written for
  senses cannot break a forms answer.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ai-dictionary`: the entry now shows the viewed word’s forms with one use
  each, loaded by one extra loopback request, with its own answer format,
  loading/failure behaviour, and unchanged read-only guarantees.

## Impact

- `neo-ext/lib/dictionary-forms-prompt.js` (new) — pure system prompt and user
  turn for the forms request.
- `neo-ext/lib/dictionary-forms-answer.js` (new) — pure JSONL reader and
  validation for form lines.
- `neo-ext/ai-dictionary-main.js` — one forms request on the existing session,
  behind the existing `neo-ext:ai-dictionary-run` channel; fixed reasons; no
  payload in logs.
- `neo-ext/ai-dictionary-window.js` — the Forms section, its states, cache and
  focus behaviour.
- `neo-ext/ai-dictionary.js` — asks for forms for the candidate on screen,
  discards late answers, and stops on close or Show More Features off.
- `neo-ext/neo-ext.css` — forms list styling under the existing entry layout.
- `locales/_template.json` and the translated locales — the few new strings.
- Tests: `dictionary-forms-prompt.test.js`, `dictionary-forms-answer.test.js`,
  `ai-dictionary-main.test.js`, `ai-dictionary-view.test.js`,
  `ai-dictionary.e2e.js`, plus the CSS guard.
- `AGENTS.md` — the AI Dictionary note gains the forms request and its prompt.
- No change to `records.json`, `library.json`, `book.json`, chapters, snapshots,
  backups, History, Simple NEO rules, or Pocket.
