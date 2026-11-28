# Design

## Context

See `proposal.md` — Why. Today `neo-ext/ai-dictionary-main.js` owns the lookup
session and makes one definitions request through `neo-ext/llm-client.js`;
`neo-ext/lib/dictionary-prompt.js` and `neo-ext/lib/dictionary-answer.js` are
pure and main-process-only. `neo-ext/ai-dictionary-window.js` renders candidates
and one entry from validated data, and `neo-ext/ai-dictionary.js` owns capture,
the request loop, and lifecycle.

Constraints that shape the approach:

- A session allows one request at a time (`session.busy`), and the forms request
  happens after the definitions answer has settled, so it can share the session.
- The IPC surface is frozen (`neo-ext:ai-dictionary-start/run/end`), as are the
  Show More Features gate, the loopback endpoint rule, and the read-only promise.
- Prompt cost matters: the adr-017 measurements show that larger prompts and
  schemas lower a 4B model's answer quality. The definitions prompt and its
  latency must not change.
- `adr-026-ddd-grasp-cleanup` is an unapplied planning change that may later move
  this logic into `ai-dictionary-settings-main.js` and a lookup service. This
  design names responsibilities, not a final file layout, so either order works.

## Goals / Non-Goals

**Goals:**

- Forms arrive for exactly the candidate on screen, from one extra request.
- A forms failure is local: it never hides or replaces definitions.
- No new setting, IPC channel, menu item, stored field, or Pocket surface.
- The definitions request, its prompt, its parser, and its latency are untouched.

**Non-Goals:**

- Analytic tense tables (`will fall`, `has fallen`), translation, etymology, or
  audio. The forms are the word's own single-token inflections.
- Editing the writer's stored AI Dictionary prompt, or adding a second prompt
  field to Settings.
- Caching forms across windows, sessions, books, or launches.
- Refactoring the existing dictionary modules (adr-026 owns that).

## Decisions

### One extra request on the existing session, dispatched by `kind`

`run(payload, owner)` in the main service keeps its shape. A payload with
`kind: 'forms'` takes a separate path; anything else runs the definitions path
exactly as today. The request reuses `session.endpoint`, `session.model`, the
same key resolution, the same `client.postChat`, the same 90-second timeout, and
the same fixed-reason logging.

Alternatives considered:

- **Carry forms in the definitions answer.** One wait, but it grows the prompt
  and the JSONL schema that the benchmark work shows a small model already
  handles with difficulty, and it makes every lookup slower for a section the
  writer may not read. Rejected.
- **A second session or a new IPC channel.** Clean isolation, but duplicates key
  resolution, the session cap, the endpoint snapshot, and the preload surface for
  no user-visible gain. Rejected.
- **Derive forms from the bundled WordNet data.** No request, but the bundled
  data may be missing or unreadable (AI Dictionary exists precisely because of
  that), and it yields no example sentences or labels. Rejected.

### New pure modules, main-process only

- `neo-ext/lib/dictionary-forms-prompt.js` exports `FORMS_SYSTEM`, the payload
  caps, `asData`, and `formsMessages({ word, pos, definition })`.
- `neo-ext/lib/dictionary-forms-answer.js` exports `parse(source, { pos })` and
  its caps.

They follow `dictionary-prompt.js` / `dictionary-answer.js`: UMD-lite, `'use
strict'`, no DOM, no IPC. They are `require`d only by the main service, so
`index.html` and `neo-ext/check-seams.js` are untouched.

The user turn carries `<word>`, `<pos>`, and `<definition>` only. The selected
word's paragraph and neighbours are deliberately absent: the model needs the
word's part of speech, not the scene, and this keeps the new request smaller and
the manuscript out of it. Delimiters inside the values are stripped by the same
`asData` rule the definitions prompt uses.

### The forms prompt is fixed; the stored prompt stays with definitions

A writer's stored AI Dictionary prompt is written for senses: it demands
definition lines, a `NONE` reply for unknown words, and candidate ordering. Sent
to the forms request it would produce definition JSONL and be discarded as
unreadable. The forms prompt therefore ships with NEO and is not editable in this
change. The Settings tab and its **Restore default prompt** keep their current
meaning.

### The answer is small and strictly validated

One JSON object per line:

```
{"word":"fell","label":"past","pos":"verb","example":"She fell on the ice."}
```

- `text` fields are trimmed; a line is dropped when `word`, `label`, or a
  recognised `pos` is missing.
- `word` is at most 40 characters and one token (hyphens allowed); `label` is at
  most 40 characters; `example` at most 300.
- A form whose `pos` is not among the candidate's parts of speech is dropped;
  the service passes that list into the parser.
- Duplicate `(word, label)` pairs collapse to the first.
- At most twelve forms survive, in answer order.
- `NONE` means no further forms. An answer with no usable line is treated as
  unreadable and gets the one silent retry the definitions path already uses.
- Reading tolerates a code fence and a one-line JSON array, exactly like
  `dictionary-answer.js`; prose lines are skipped.

The window composes the first row from the candidate itself (label `base`,
`singular`, or `positive` by part of speech, and `base` when the candidate has
several parts of speech) and appends the model's rows, skipping any row that
repeats the candidate spelling. That keeps the base row correct even when the
model omits it or answers `NONE`.

### The window owns the forms section and the per-window cache; the orchestrator owns transport

`open()` gains an `onForms(candidate)` callback. The window calls it when it
renders an entry whose forms are not cached, and exposes `setForms(key, value)`
and the existing failure/retry pattern for that key.

Cache key: normalized word plus sorted parts of speech, because “lead” as a noun
and “lead” as a verb are different form sets and must not share a cache row. The
window keeps the cache for its own lifetime only.

The orchestrator (`ai-dictionary.js`) performs the request:

```
aiDictionaryRun({ session, kind: 'forms', word, pos, definition })
```

It stores the key it asked for on `current`. On answer it renders only if the
window is open, Show More Features is still on, and the key is still the one on
screen; otherwise the answer is dropped, not cached.

The forms **Try again** has its own callback, held by the window per key and kept
apart from the definitions window's existing `onRetryCb`, so a retry can never
re-run the definitions request or the other way round.

A forms answer with the `session` reason means the lookup window expired or was
dropped. The orchestrator then clears `session` and opens a new one exactly as
the definitions path does before retrying; otherwise **Try again** would loop
against a dead session until the writer closes the window.

A shared session controller is not aborted on a candidate change: aborting it
would abort the session for the definitions request too. The key-and-window guard
is the stale protection instead, and `stop()` already ends the session, which
aborts any request in flight.

### Loading and failure stay inside the section

`renderEntry` appends a `section.neo-ext-aidict-forms` host with an `h4` and a
status line. States:

- **pending** — a `role="status"` line saying the forms are loading; no focus
  change, so the entry word keeps the keyboard where the writer left it.
- **ready** — a list of rows: form word, muted grammar label, example in
  quotation marks. All strings are text nodes.
- **empty** — the base row plus a short line saying no other forms were found.
- **failed** — a short sentence and a **Try again** button that joins the Tab
  ring through the existing `focusables` list.

`Esc`, close, backdrop click, and Show More Features off keep their current
paths; the forms section adds no listeners of its own.

### Follow the existing surface rules

- CSS: new `.neo-ext-aidict-forms*` rules in `neo-ext/neo-ext.css`, every numeric
  `font-size` as `calc(<px> * var(--ui-text, 1))`, so Interface text still scales
  the dialog's text and never its box. `scripts/ai-dictionary-css.test.js` gains
  the new class names in its list.
- Strings: new window text goes through the local `x()` helper and the locale
  template; grammar labels returned by the model are shown as they arrive, while
  the three composed base labels are translated.
- Read-only: no new file write path, no History recorder call, no `insertText`.

## Risks / Trade-offs

- **A small model invents or repeats forms** → strict per-line validation, POS
  filter, duplicate collapse, base row composed from the candidate, one silent
  retry, and a manual spot-check with the configured model before release.
- **The forms request queues behind a retry or a slow definitions answer** →
  `session.busy` already refuses a concurrent call with a fixed reason; the
  section shows its message and **Try again** rather than a spinner that lies.
- **Noun and verb forms for the same spelling collide** → the cache key includes
  the parts of speech, and the render/late-answer guard compares the whole key.
- **Prompt/schema growth degrades the definitions answer** → definitions are not
  touched; forms use their own prompt and their own smaller payload.
- **adr-026 reorganises `ai-dictionary-main.js`** → the forms path is one
  self-contained function plus two pure modules; whichever module ends up owning
  the lookup calls it, and no task depends on a file that adr-026 may move.
- **A writer expects analytic tenses** → the Forms section names its labels and
  the proposal records the limit explicitly; adding a tense table would be its own
  change with its own prompt budget.

## Migration Plan

No data migration and no stored field. Ship as a normal fork release; rollback is
deleting the forms section and the two pure modules, which leaves the existing
lookup byte-for-byte as it was.

## Open Questions

None. The two user-facing choices (forms with one use each; forms in the same
entry from a second request) are settled and recorded in the specs.
