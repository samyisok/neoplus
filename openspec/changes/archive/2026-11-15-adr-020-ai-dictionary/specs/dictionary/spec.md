# Spec Delta

## MODIFIED Requirements

### Requirement: Dictionary entry in the editor's context menu

The system SHALL offer **Dictionary…** and **Thesaurus…** in the right-click menu of the manuscript and the notes page when a single word can be resolved.

- The entries SHALL appear only when the right-click lands inside an editable chapter body, the notes editor, or a footnote's text, and a single word can be resolved from the pointer or from a selection of exactly one word.
- A selection of two or more words SHALL suppress both entries, even when the pointer rests on one of the selected words.
- Both entries SHALL appear only while NEO's spellcheck language is a variety of English. That language is a library-wide setting, not a per-book setting.
- Each entry SHALL appear only while its own bundled data is present and readable; a missing dictionary data set SHALL hide Dictionary… without hiding Thesaurus….
- Both entries SHALL appear only while Show More Features is on; Simple NEO SHALL show neither.
- On macOS, where NEO's own Look Up menu replaces the native menu for a one-word selection, both **Dictionary…** and **Thesaurus…** SHALL appear in that menu and behave identically.
- Dictionary… SHALL come before Thesaurus…, and neither entry's place or availability SHALL depend on the other.
- A third lexical entry, **AI Dictionary…**, may appear between them. It is governed by its own requirements and SHALL NOT change the availability, order, or behavior of Dictionary… and Thesaurus….
- These entries SHALL NOT change the existing Cut, Copy, Paste, Select All, screenplay page-break, or spellcheck-suggestion choices.
- No Dictionary… or Thesaurus… entry SHALL appear on the shelf, in the snapshot view, in a placeholder or non-editable page, or when no book is open.

#### Scenario: Right-click a word while writing

- **WHEN** the writer right-clicks the word “batch” in an open chapter and Show More Features is on
- **THEN** the context menu shows Dictionary… and Thesaurus… with the usual editing choices
- **AND** choosing Dictionary… opens the definition window for “batch”

#### Scenario: Non-English interface language

- **WHEN** NEO's spellcheck language is French and the writer right-clicks a word
- **THEN** neither Dictionary… nor Thesaurus… appears

#### Scenario: Selection spans several words

- **WHEN** the writer has selected “a batch of” and right-clicks one of those words
- **THEN** no Dictionary… entry appears

#### Scenario: Dictionary data missing

- **WHEN** the dictionary data cannot be read but the thesaurus data can
- **THEN** the menu shows Thesaurus… and no Dictionary…

#### Scenario: AI Dictionary adds no dependency

- **WHEN** no local model is configured, or the AI Dictionary window is unavailable
- **THEN** Dictionary… and Thesaurus… are still offered exactly as before

#### Scenario: Simple NEO

- **WHEN** Show More Features is off
- **THEN** the menu shows no Dictionary… or Thesaurus… entry, and right-click otherwise behaves as before

#### Scenario: Selected word on macOS

- **WHEN** the writer selects one word on macOS and opens the context menu
- **THEN** NEO's Look Up menu offers Look Up, Dictionary…, and Thesaurus…
