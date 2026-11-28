# Changelog

All notable changes to this project, one section per ADR. Each section names the
archived OpenSpec change that holds its proposal, spec delta, and review under
`openspec/changes/archive/`. Newest first.

## ADR-027: AI Dictionary word forms
`2026-11-28-adr-027-ai-dictionary-word-forms`

- Add word forms under an AI Dictionary entry: a looked-up verb shows its tenses, a noun its plural, and an adjective its comparison, each with a short example, loaded by one extra local request and never inserted into the manuscript.

## ADR-026: Split large modules by responsibility
`2026-11-28-adr-026-ddd-grasp-cleanup`

- Split the fork's largest modules along their existing responsibilities without changing behavior: the records store and pane, Grammar, the word context, AI Dictionary settings, Inventory, the backup main-process code, and the Settings control types now each have one owner, with the public globals, IPC names, stored files, and Simple NEO behaviour unchanged.

## ADR-025: Records sorted by last modified
`2026-11-18-adr-025-record-modified-sort`

- List records newest-modified first inside each folder and **Unsorted**, backed by a hidden last-modified time; an existing library reorders on first open to each record's newest existing stamp.

## ADR-024: Focus a new record's description
`2026-11-18-adr-024-record-description-focus`

- Put the caret in a new record's description after Enter, including folder **+** and **Create Record…**, and unfold a folded group so the description is visible; clicking away still saves without stealing focus.

## ADR-023: Collapse record metadata behind details
`2026-11-18-adr-023-record-metadata-toggle`

- Collapse a record's folder, profile, and tag controls behind a **Details** button so each expanded card shows its title and description first; a tag search opens the matching record's details automatically.

## ADR-022: Record profiles
`2026-11-17-adr-022-record-profiles`

- Add record profiles to the Records pane: **All Records** plus named profiles above the search field, a record may belong to several profiles, each book remembers its profile on this device, and **Create Record…** / **Find Record…** respect the selected profile.

## ADR-021: No cover-art prompt
`2026-11-15-adr-021-no-cover-prompt`

- Remove the one-time prompt to add a cover-art API key when a story passes 1,000 words; automatic painting for configured writers and the abstract shelf cover are unchanged.

## ADR-020: AI Dictionary
`2026-11-15-adr-020-ai-dictionary`

- Add AI Dictionary… beside Dictionary… and Thesaurus… in the editor's one-word menu and the Look Up popup: the local model suggests the closest spellings for a misspelled or uncommon word, the window shows candidates with their senses, synonyms, and examples, and Settings gains an AI Dictionary tab that follows AI Grammar; the offline Dictionary… is unchanged and the lookup never edits the book.

## ADR-019: Merge upstream 1.6.3
`2026-11-07-adr-019-merge-upstream-1-6-3`

- Merge upstream 1.6.1–1.6.3 into the fork: chapter headings with no title, snapshot thinning keeping unavailable history, typewriter scrolling at a page top, soft-hyphen marks, EPUB subtitles, quotes following the writer's own language, the portable .exe installer, Vietnamese and French, and File → Library Folder… now moving the books and offering NEO Pocket's iCloud folder.

## ADR-018: Grammar settings
`2026-11-01-adr-018-grammar-settings`

- Give Grammar its own AI settings in Settings → AI Grammar — endpoint, model, API key, and an editable prompt with Restore default prompt — falling back to the Rewrite settings whenever a field is left empty; the Rewrite tab becomes AI Rephrasing and gains Restore default prompt and Restore default profiles.
- Rename the Settings tabs to AI Rephrasing and AI Grammar, and give each setting its own padded block so a label is not read as part of the block above, with Replace…/Choose… matching the field height.

## ADR-017: Grammar analysis
`2026-11-01-adr-017-grammar-analysis`

- Add Grammar… for a selected passage: the local model lists grammar fixes and style advice, a board shows the corrected text, the original, and joined cards, and Replace applies only the fixes as one undoable edit recorded in History.
- Keep the writer's words where they are easy to read: the Grammar text keeps the full width, the cards sit under it in rows, and each line leaves the middle of the marked word for the middle of its card's top border, with a gap so it does not cross the sentence.
- Fix the Grammar board's quiet failures: a whole-sentence answer highlights only the changed word, a report the model repeats becomes one card instead of a not-applied twin, a fix found in the context paragraphs is dropped, a missing article joins a line through a caret, Suggest style shows a wheel and its "Nothing to suggest." sits under the button, and a pass waits 90 seconds rather than 30.

## ADR-016: Interface text size
`2026-10-31-adr-016-ui-text-size`

- Add Interface text to Settings: enlarge the text in the right pane's Records, Inventory, and History views, in dialogs, and in messages without enlarging their boxes, on its own scale beside Interface Size.

## ADR-015: Interface Size setting
`2026-10-31-adr-015-interface-size-setting`

- Add Interface Size to Settings → General: enlarge NEO's own interface (not the page) from 90% to 300%, with a live preview, Cancel and Save, the same value as View → Interface Size, and working in Simple NEO too.

## ADR-014: History of replacements
`2026-10-31-adr-014-history-tab`

- Add a read-only History tab to the right pane recording every replacement by Rephrase and the thesaurus, with both texts, the date, and the chapter number at the moment, stored with the book.

## ADR-013: Rephrase hardening
`2026-10-31-adr-013-rephrase-hardening`

- Harden Rephrase: the timeout covers a stalled response body, the dialog refuses to open over another one, Try again is a keyboard-accessible button, Settings shows sentences instead of reason codes, Simple NEO stops an open window, and the selection limits have one owner.

## ADR-012: Rephrase with the local model
`2026-10-31-adr-012-rephrase-local-llm`

- Add Rephrase… for a selected phrase or paragraph: the local model writes one rewrite per profile, cards fill as they arrive, and choosing one replaces the selection as a single undoable edit. Settings gain tabs and an AI tab with the endpoint, model, key, and editable profiles.

## ADR-011: Inventory modal focus
`2026-10-29-adr-011-inventory-modal-focus`

- Make the Inventory dialog follow NEO: it uses the app's modal surface, theme, and Interface Size, keeps focus and scroll through every re-render, shows a picked item even when the search hides it, and keeps one amount contract (sign, digits, separators refused).

## ADR-010: Inventory modal UI
`2026-10-29-adr-010-inventory-modal-ui`

- Give the Inventory dialog room to work: a larger window with a scrollable item list, new-item fields behind a **+ New item** reveal, and an amount field that takes one sign and digits only.

## ADR-009: Inventory fixes
`2026-10-29-adr-009-inventory-fixes`

- Keep Inventory whole: an unreadable chapter never retires its transactions, a pending save stays with its book, a merge cannot write a ledger NEO would refuse, and Simple NEO stops reading and writing; the dialog sits above the panes and folds reset when reopened.

## ADR-008: Inventory
`2026-10-29-adr-008-inventory`

- Add Inventory: keep coins, health, and other state as transactions anchored to the phrase that moved them, see balances as of the chapter you are in, jump to each change, and let deleting the words retire the transaction.

## ADR-007: Record tag fixes
`2026-10-28-adr-007-record-tag-fixes`

- Keep record tags whole: the 50-tag limit counts only live tags, a merge never drops a tag or its removal, a corrupt `records.json` recovers from `.bak`, and a tag tint re-reads one chapter instead of the book and stops when Simple NEO is on.

## ADR-006: Record tags
`2026-10-28-adr-006-record-tags`

- Add record tags: select a phrase in a chapter to create or find its tagged record, keep several multi-word tags on a record, search the book from a tag, and optionally tint tagged names with the status-bar eye.
- Let the Records search match a record's tags as well as its title and description, and forward every fork choice from the macOS Look Up popup to its feature.

## ADR-005: Records tab
`2026-10-27-adr-005-records-tab`

- Add a Records view to the right-hand notes pane: library-wide character and item records, folders, plain-text descriptions, inline confirmation, and highlighted search.
- Include the library's `records.json` and its recovery copy in daily and book backups.

## ADR-004: Resizable side pane
`2026-10-25-adr-004-resizable-side-pane`

- Add a draggable right-hand pane with a keyboard resize handle: its width is remembered per device, and the page, Darlings, and Outline cards follow it.

## ADR-003: Dictionary
`2026-10-25-adr-003-dictionary`

- Add an offline English Dictionary… to the editor's right-click menu and the macOS Look Up popup: definitions and usage examples grouped by part of speech, read-only, never touching the manuscript.
- Move the Thesaurus and the new Dictionary to the Open English WordNet 2025 edition, so both features share one maintained source and one licence story (CC BY 4.0 plus the WordNet notice, both shipped with the data).

## ADR-002: Thesaurus
`2026-10-25-adr-002-thesaurus`

- Add an offline English Thesaurus… to the editor's right-click menu, with synonyms grouped by part of speech and relation, replacing the word as one undoable edit.

## ADR-001: Book backup and settings
`2026-10-25-adr-001-book-backup-and-settings`

- Add File → Backup Book… for a timestamped copy of the open book and File → Settings… with the backup folder used by manual and daily backups.
