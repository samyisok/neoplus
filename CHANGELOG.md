# Changelog

All notable changes to this project, one section per ADR. Each section says what
the change does, how to use it, and what to know before relying on it, and names
the archived OpenSpec change that holds its proposal, spec delta, and review under
`openspec/changes/archive/`. Newest first.

## ADR-028: Merge upstream NEO 2.0.0
`2026-11-28-adr-028-sync-upstream-2-0`

The fork now sits on upstream NEO **2.0.0** instead of a rewritten copy of 1.6.3.
The merge brings 646 upstream commits across 140 files: the window is split into
`app/*.js`, Show More Features becomes per-feature **Options**, LitRPG boxes,
Danish and Ukrainian spellcheck, the 2.0 Pocket, and the 2.0 paperback work. The
merge base is now real upstream history, so the next release merges normally
instead of confusing GitHub with 646 commits behind.

**How to use:** nothing changes for a writer. Every fork tool (Records,
Inventory, History, Rephrase, Grammar, AI Dictionary, the offline Dictionary and
Thesaurus, the resizable pane, Interface Size and Interface text) is on the
desktop, beside 2.0's own features. The first launch of a pre-2.0 library runs
upstream's one-time Options setup: Show More Features on becomes every feature
on, off becomes every feature off with simple NEO's quiet defaults.

**Good to know:** the version is `2.0.0+fork.28`. The seams moved with the split
(`app/core.js`, `app/editor.js`, `app/menu.js`, `app/shelf.js`,
`app/spellcheck.js`), and `neo-ext/check-seams.js` asserts the new paths. The
preload bridge now loads before `window.neo`, because upstream's test reads the
last exposed object. Simple NEO no longer exists, so its fork e2e cases are
replaced by checks that a 2.0 feature switch does not hide the fork's panes. No
library file, book, sidecar, or settings key changes. Upstream 2.0's own lint
violations are left alone; no upstream file was reformatted for the fork.

## ADR-027: AI Dictionary word forms
`2026-11-28-adr-027-ai-dictionary-word-forms`

The AI Dictionary entry now shows the viewed word's forms under its senses: the
base form and its inflections, each with a grammar label and one short example.
A verb shows base, third-person singular, past, past participle, and present
participle; a noun shows singular and plural; an adjective or adverb shows its
comparison where one exists. The definitions answer, its prompt, and its latency
are unchanged.

**How to use:** select one word, right-click, choose **AI Dictionary…** (or use
**Look Up** on macOS), and pick a candidate. The Forms section loads below its
senses; a failed forms request keeps the definitions readable and offers its own
**Try again**.

**Good to know:** forms come from one extra request on the same local session and
carry only the candidate word, its parts of speech, and its first definition,
never story text. They are display-only, cached per word for the window, and
never reach a chapter, note, book, library, snapshot, or History entry. Show More
Features must be on; Pocket and Simple NEO have none of it.

## ADR-026: Split large modules by responsibility
`2026-11-28-adr-026-ddd-grasp-cleanup`

A behavior-preserving split of the fork's largest modules into small owners: the
records store and pane, Grammar, the word context, AI Dictionary settings,
Inventory, the backup main-process code, and the Settings control types. Each
concern now has one owner, and `AGENTS.md` records the module map.

**How to use:** nothing to do — there is no user-visible change.

**Good to know:** public globals, IPC names, stored files, Simple NEO, and Pocket
are frozen. A public architecture guard asserts the script load order, the seam
registration, and the four public globals, and the backup exports keep working
through modules built at startup.

## ADR-025: Records sorted by last modified
`2026-11-18-adr-025-record-modified-sort`

Records inside each folder group, and inside **Unsorted**, now list from newest
last-modified to oldest, so the character or item just touched sits at the top.
Folder headings keep their alphabetical order.

**How to use:** nothing to do; the order follows your edits. Creating a record or
changing its title, description, folder, tags, or profiles moves it to the top of
its group on the next render.

**Good to know:** the last-modified time is hidden and never shown in the card.
Older records derive it from their newest existing stamp, so no migration write
happens. Viewing, Details, search, profile selection, and merge do not refresh
it, merge keeps the newer time, and nothing is written merely to sort.

## ADR-024: Focus a new record's description
`2026-11-18-adr-024-record-description-focus`

Press Enter on a new record's title and the caret lands in that record's
description, with its group unfolded so the description is on screen.

**How to use:** in the Records tab, choose **+ Record** (or a folder's **+**),
type a title, and press Enter. **Create Record…** from a manuscript selection
uses the same focus helper.

**Good to know:** clicking away still saves the record but leaves focus in the
destination you clicked and does not change the group's folded state. Esc
discards the draft, an empty title creates nothing, and focus is presentation
only — no new field, save, or book write.

## ADR-023: Collapse record metadata behind details
`2026-11-18-adr-023-record-metadata-toggle`

An expanded record now shows only its title and description. The folder selector,
profile chips, and tag chips sit behind one quiet **Details** button, so the words
stay in front of the writer.

**How to use:** expand a record and choose **Details** to show its folder,
profiles, and tags; choose it again to hide them. A search that matches a tag
opens that record's details automatically so the matching tag is visible.

**Good to know:** details start hidden and are for this view only. Folding a
record, leaving Records, switching books, or changing the search forgets them,
and no choice is written to `records.json`, `library.json`, `book.json`, or
`localStorage`. While hidden, the controls leave the tab order and the
accessibility tree.

## ADR-022: Record profiles
`2026-11-17-adr-022-record-profiles`

Records stay library-wide, but the writer can now file them into named profiles
for a book, a series, or a shared world and show one profile at a time. A record
may belong to several profiles, so a shared character or series-wide item appears
in each.

**How to use:** in the Records pane, use the profile bar above the search field:
choose **All Records**, **+ Profile** to create one, or the pencil and minus on a
profile to rename or delete it. An expanded record's profile chips add and remove
memberships; **Add profile…** is in the metadata row.

**Good to know:** a deleted profile never deletes a record and can be recreated
under the same name as a new identity. Each book remembers its chosen profile on
this device only. **Create Record…** adds the selected profile, while **Find
Record…** returns to **All Records** first so a profile cannot hide an existing
record. Profiles live in `records.json`, merge across devices per id, and travel
in both backups.

## ADR-021: No cover-art prompt
`2026-11-15-adr-021-no-cover-prompt`

NEO no longer interrupts a writer at 1,000 words to ask for a cover-art API key.
Automatic painting still runs silently for writers who configured a key, and the
abstract shelf cover still appears for everyone else.

**How to use:** nothing to dismiss. To get painted covers, set a cover-art key in
NEO's cover-art controls; with automatic painting on, the cover appears in the
background.

**Good to know:** manual **Cover Art…** is unchanged, and an existing painted or
abstract cover is never removed by this change.

## ADR-020: AI Dictionary
`2026-11-15-adr-020-ai-dictionary`

A one-word lookup for the word the bundled dictionary cannot answer: a
misspelling, an uncommon spelling, or a rare inflection. The local model returns
the closest candidate words with their senses, synonyms, and examples, and the
offline dictionary keeps its place and its data.

**How to use:** select one English word in a chapter, right-click, and choose
**AI Dictionary…** (or use **Look Up** on macOS). Pick a candidate to read its
senses; **Settings → AI Dictionary** sets the endpoint, model, key, and prompt.

**Good to know:** the lookup is read-only and never edits the manuscript. Empty
endpoint or model follows AI Grammar, then AI Rephrasing, then the built-in local
model; the key falls back the same way. A remote endpoint is refused, Show More
Features must be on, and Pocket and Simple NEO have none of it.

## ADR-019: Merge upstream 1.6.3
`2026-11-07-adr-019-merge-upstream-1-6-3`

Merge upstream NEO 1.6.1–1.6.3 into the fork. It brings script and manuscript
fixes, snapshot thinning that keeps unavailable history, typewriter scrolling at a
page top, hyphenation marks, EPUB subtitle fixes, quotes that follow the writer's
own language, the portable Windows installer, Vietnamese and French
translations, and a File → Library Folder… that moves the books and offers NEO
Pocket's iCloud folder.

**How to use:** the upstream fixes need no new step. After a move, use
**File → Library Folder…** and NEO moves the books; on a Mac it also offers Pocket's
iCloud folder.

**Good to know:** this is an upstream merge; the fork's own features keep their
seams and their behavior.

## ADR-018: Grammar settings
`2026-11-01-adr-018-grammar-settings`

Grammar gets its own AI settings in **Settings → AI Grammar**: endpoint, model,
API key, prompt, **Test connection**, and **Restore default prompt**. An empty
endpoint or model follows the AI Rephrasing setting, and an untouched default
prompt is stored empty so a later improvement to NEO's prompt still reaches the
writer.

**How to use:** open **File → Settings… → AI Grammar**, fill in the fields, and
**Save**. Leave endpoint or model empty to inherit AI Rephrasing. The Rewrite tab
is now **AI Rephrasing** and its base instruction and profiles also carry restore
buttons.

**Good to know:** each setting sits in its own padded block, and Choose…/Replace…
match the field height. The key is the secret `grammar-key`, falling back to
`rephrase-key` unless the writer cleared it. Settings are per device in
`settings.json`; a failed settings load refuses the save, and a remote endpoint is
refused by the loopback rule.

## ADR-017: Grammar analysis
`2026-11-01-adr-017-grammar-analysis`

**Grammar…** sends a selected passage to the local model and shows a board with
the corrected text, the original, and numbered cards. Green marks accepted fixes,
red marks grammar, yellow marks style, and lines join each mark to its card.
**Replace** applies only the accepted fixes as one undoable edit and records it in
History. **Suggest style** asks for style advice without changing grammar.

**How to use:** select a word, phrase, or paragraph (up to 1,200 characters in one
block), right-click, and choose **Grammar…** (or **Look Up** for one word on
macOS). Review the cards, then choose **Replace**; **Suggest style** sits beside
it.

**Good to know:** the board's text keeps the full width and the cards sit under it
in rows, with a gap so a line never crosses the sentence. The model never supplies
a corrected passage: a quote that is not in the selection, or an issue found only
in the context paragraphs, is dropped. Clean text says so. A pass waits 90
seconds, runs at temperature 0, and only **Replace** writes. Show More Features
must be on.

## ADR-016: Interface text size
`2026-10-31-adr-016-ui-text-size`

**Settings → General → Interface text** enlarges only the text of NEO's own
surfaces: the right pane, the fork's dialogs, its messages, and its hints. The
boxes, the pane width, and Interface Size stay where they are.

**How to use:** open **File → Settings… → General**, adjust **Interface text**
between 90% and 200%, and **Save**; **Reset** returns it to 100%.

**Good to know:** the shelf, the navigation pane, and menus keep following
Interface Size. The value is remembered per device and can be set without moving
Interface Size.

## ADR-015: Interface Size setting
`2026-10-31-adr-015-interface-size-setting`

**Settings → General → Interface Size** enlarges NEO's own interface (not the
page) from 90% to 300%, with **Smaller**, the percentage, **Larger**, **Reset**, a
live preview, **Cancel**, and **Save**. It is the same value as
**View → Interface Size**.

**How to use:** open **File → Settings… → General**, change the size, and **Save**;
**Cancel** or Esc restores the value stored when the window opened, and a
**View → Interface Size** step taken while the window was open is kept.

**Good to know:** everything except the page scales, including the fork's
messages and dialogs, which divide their own widths and heights so they stay on
screen at 300%. The page zoom, editor type size, and page width are separate. It
works in Simple NEO too.

## ADR-014: History of replacements
`2026-10-31-adr-014-history-tab`

The right pane gains a read-only **History** view: every replacement a NEO tool
made in the open book, newest first, with both texts, the tool (and a Rephrase
profile where one was used), the time, and the chapter number as it stood then.

**How to use:** open a book and choose **History** in the right pane's view strip
(on the Manuscript and Notes tabs). Rows are for reading only.

**Good to know:** History restores nothing — Snapshots is where words come back.
It is stored in the book folder as `neo-ext-history.json`, merges across devices
by entry id, is capped at 4 MB and 10,000 entries, and travels in both backups.
The Thesaurus, Rephrase, and Grammar write to it. A book switch reloads it, and
Show More Features must be on.

## ADR-013: Rephrase hardening
`2026-10-31-adr-013-rephrase-hardening`

Hardening for **Rephrase…**: the timeout covers a stalled response body, the
dialog refuses to open over another NEO dialog, a failed card's **Try again** is a
keyboard-accessible button, Settings shows full sentences instead of reason codes,
Simple NEO closes an open window, and the selection limits have one owner.

**How to use:** the flow is unchanged — select a phrase or paragraph, right-click,
choose **Rephrase…**, and pick a card.

**Good to know:** a 404 is reported as a missing model, not a host problem, and
the log records only a fixed reason, never the endpoint, key, prompt, selection,
or reference text.

## ADR-012: Rephrase with the local model
`2026-10-31-adr-012-rephrase-local-llm`

**Rephrase…** sends a selected word, phrase, or paragraph to the local model and
offers one rewrite per writing profile (Polite, Common, Natural, Heroic, Terse by
default). Cards fill as answers arrive, and choosing one replaces the selection as
a single undoable edit.

**How to use:** select up to 1,200 characters in one paragraph or heading,
right-click, and choose **Rephrase…** (or **Look Up** for one word on macOS). Pick
a card; **Settings → AI Rephrasing** edits the endpoint, model, key, base
instruction, profiles, and offers **Test connection**.

**Good to know:** only loopback endpoints are allowed and redirects are not
followed. Each call gets 30 seconds and the queue 120 seconds; a reply that is
empty, copies the context, or is far too long is rejected once, then the card
offers **Try again**. The key is an encrypted secret in `settings.json`, the
replacement appears in History, and opening or cancelling the window writes
nothing. Show More Features must be on.

## ADR-011: Inventory modal focus
`2026-10-29-adr-011-inventory-modal-focus`

The Inventory dialog now follows NEO: it uses the app's modal surface, theme, and
Interface Size, keeps focus and scroll through every re-render, shows a picked
item even when the search hides it, and keeps one amount contract.

**How to use:** select a phrase in a chapter, right-click, choose **Inventory…**,
search or pick an item, enter an amount, and **Save**. The dialog keeps your place
while you work.

**Good to know:** an amount takes one leading sign and digits only; a separator, a
second sign, or a sign after the first character is refused and the last valid
value kept. Cancel, Esc, and a backdrop click close without writing.

## ADR-010: Inventory modal UI
`2026-10-29-adr-010-inventory-modal-ui`

The Inventory dialog got room to work: a larger window, a scrollable item list,
new-item fields behind a **+ New item** reveal, and a simpler amount field.

**How to use:** select a phrase, right-click, choose **Inventory…**, then **+ New
item** to name an item (with an optional category), enter the amount, and
**Save**.

**Good to know:** the item list stretches and scrolls while Save and Cancel stay
at the bottom, and a picked row stays visible even when a search excludes it.

## ADR-009: Inventory fixes
`2026-10-29-adr-009-inventory-fixes`

Hardening for Inventory: an unreadable chapter never retires its transactions, a
pending save stays with the book it was recorded in, a merge cannot write a ledger
NEO would refuse, and Simple NEO stops reading and writing. The dialog sits above
the panes, and folds reset when the view is reopened.

**How to use:** the flow is unchanged — select a phrase, choose **Inventory…**,
and save a transaction; open the **Inventory** tab to see balances and the log.

**Good to know:** while any chapter is unreadable or still in iCloud, the pane says
it is waiting and nothing is retired or moved.

## ADR-008: Inventory
`2026-10-29-adr-008-inventory`

A book can carry a ledger of items and status — coins, health, magic — recorded as
transactions anchored to the phrase that moved them. The Inventory view shows the
balance as of the chapter the writer is in, plus the whole log.

**How to use:** select a phrase in a chapter, right-click, and choose
**Inventory…**; pick an item or name a new one, enter a signed amount such as
`+200` or `-50`, and **Save**. Open the **Inventory** tab in the right pane to see
balances, jump to a change, or remove a transaction after a confirmation.

**Good to know:** balances count the open chapter and the chapters before it, in
book order, labelled by chapter title. A transaction follows its phrase through
edits and retires only when the words are gone from the book; an ambiguous match
keeps its anchor rather than guessing. The ledger is `neo-ext-inventory.json` in
the book folder, merges across devices, and the view never writes the manuscript.
Show More Features must be on.

## ADR-007: Record tag fixes
`2026-10-28-adr-007-record-tag-fixes`

Hardening for record tags: the 50-tag limit counts only live tags, a merge never
drops a tag or its removal, a corrupt `records.json` recovers from its `.bak`, and
the tag tint re-reads one chapter instead of the book and stops when Simple NEO is
on.

**How to use:** tags work as before — select a phrase, choose **Create Record…**
or **Find Record…**, and add tags in the record's details.

**Good to know:** a removal frees a tag place, equal event stamps resolve toward
removal, and an unreadable tag is dropped alone while its record is kept.

## ADR-006: Record tags
`2026-10-28-adr-006-record-tags`

Tags link a record to a phrase in the manuscript. Selecting a phrase can create or
find its record, a record can carry several multi-word tags, and the Records
search matches tags as well as titles and descriptions.

**How to use:** select a phrase in a chapter, right-click, and choose **Create
Record…** or **Find Record…**. In a record's details, type in the tag field and
choose **+ Tag**; choose a tag chip to find it in the manuscript. The status bar's
eye turns the name tint on and off.

**Good to know:** a tag is at most 120 characters, a record holds 50 live tags, and
tags merge per id. The tint uses the CSS Highlight API, never changes the chapter,
paints at most 200 tags and 2,000 ranges, and is remembered per device. Show More
Features must be on.

## ADR-005: Records tab
`2026-10-27-adr-005-records-tab`

The right-hand notes pane gains a **Records** view: library-wide character, item,
and place records with folders, plain-text descriptions, inline delete
confirmation, and highlighted search.

**How to use:** open a book and choose **Records** in the right pane's view strip
(on the Manuscript and Notes tabs). Use **+ Record** and **+ Folder** in the
toolbar; a record is edited in place, and Enter ends a new title.

**Good to know:** records are library-wide on purpose, so every book shows the
same list. They live in `records.json` at the library root with a `.bak`, and both
daily and book backups carry the file. Descriptions are plain text, and search
paint never changes the file. Show More Features must be on.

## ADR-004: Resizable side pane
`2026-10-25-adr-004-resizable-side-pane`

The right-hand pane gains a draggable separator, and its width is remembered per
device. The page, the Darlings list, and the Outline cards follow the pane.

**How to use:** drag the separator between the page and the pane. With the
separator focused, **←** and **→** resize (hold **Shift** for a bigger step), and
**Home**/**End** jump to the smallest and largest width.

**Good to know:** the width is stored in this device's `localStorage`, never in the
library. A pinned pane and Darlings stop at the room the page leaves; the Outline
board is exempt because its cards are meant to shrink. In Simple NEO the separator
is hidden and the pane stays 250 px, while the chosen width waits for the switch.

## ADR-003: Dictionary
`2026-10-25-adr-003-dictionary`

**Dictionary…** gives offline English definitions and usage examples grouped by
part of speech, read-only and never touching the manuscript.

**How to use:** select one word in a chapter, right-click, and choose
**Dictionary…** (or use **Look Up** on macOS).

**Good to know:** the Thesaurus and the Dictionary share the Open English WordNet
2025 edition, with the CC BY 4.0 licence and WordNet notice shipped with the data.
Show More Features must be on.

## ADR-002: Thesaurus
`2026-10-25-adr-002-thesaurus`

**Thesaurus…** offers offline English synonyms grouped by part of speech and
relation, and replaces the selected word as one undoable edit.

**How to use:** select one word in a chapter, right-click, and choose
**Thesaurus…** (or use **Look Up** on macOS); pick a synonym to replace it.

**Good to know:** the data is Open English WordNet 2025, shared with the
Dictionary. The replacement is a single undo step and is recorded in History.
Show More Features must be on.

## ADR-001: Book backup and settings
`2026-10-25-adr-001-book-backup-and-settings`

**Backup Book…** writes a timestamped copy of the open book, and **Settings…**
holds the backup folder used by manual and daily backups.

**How to use:** open a book and choose **File → Backup Book…**. To change where
backups go, open **File → Settings… → Backup** and choose a **Backup folder**
(**Choose…**), then **Save**. The default is the library's own `Backups` folder.

**Good to know:** the daily backup writes a zip of the whole library to that folder
too, one per day, with the last 14 kept. It runs in its own process shortly after
launch and names any iCloud placeholder it had to leave out. Settings and the
cover-art key live outside the library, in Electron's user data folder.
