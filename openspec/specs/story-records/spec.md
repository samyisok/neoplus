# story-records Specification

## Purpose
Lets a writer keep one set of notes about the people, items, and places in their books — shared by every book in the library — and find, edit, group, and back them up without leaving NEO.

## Requirements

### Requirement: Records in the right-hand pane

The right-hand slide-over pane SHALL offer two views, **Notes** and **Records**, with its existing notes unchanged.

- The pane SHALL show a two-item tab strip above its title block while it is open on the Manuscript or Notes bottom tab and Show More Features is on; **Notes** SHALL remain the view the pane opens first.
- Choosing **Notes** SHALL show the pane's current content unchanged: sticky notes while writing, or the current chapter's notes on the Notes tab.
- Choosing **Records** SHALL replace the pane's content with the records list. The bottom tab, the page, the left chapter list, and the Notes page SHALL NOT change.
- The tab strip SHALL be operable by keyboard, with Left and Right moving between the two views and Home and End reaching the first and last.
- Outline and Darlings SHALL keep their loose cards and snapshots without the tab strip.
- With Show More Features off, the tab strip SHALL be hidden, the pane SHALL stay on Notes, and existing records SHALL be left untouched for when it returns.
- A bare Esc inside Records SHALL NOT leave the book; in the search field it SHALL clear the query, and in a pending confirmation it SHALL cancel it.
- Pocket SHALL show no Records view.

#### Scenario: Open Records while writing

- **WHEN** the writer hovers the right edge, pins the pane, and chooses Records
- **THEN** the records list replaces the pane's sticky notes and the Manuscript tab remains selected at the bottom

#### Scenario: Records on the Notes tab

- **WHEN** the writer is on the Notes tab and chooses Records in the pane
- **THEN** the records list replaces the chapter notes in the pane; the notes page stays as it was

#### Scenario: Back to Notes

- **WHEN** the writer chooses Notes from the records view
- **THEN** the pane's previous content returns, unchanged

#### Scenario: Simple NEO

- **WHEN** Show More Features is off
- **THEN** the pane shows no tab strip and no Records choice, and stays on its notes

#### Scenario: Keyboard tabs

- **WHEN** the pane tab strip has keyboard focus and the writer presses Right Arrow on Notes
- **THEN** Records opens in the pane, and Left Arrow returns to Notes

#### Scenario: Escape does not leave the book

- **WHEN** Records is open, no confirmation is showing, and the writer presses Esc
- **THEN** Records stays open and the writer stays in the book

### Requirement: Adding and editing a record

The system SHALL let the writer add a record with a title and a multiline plain-text description, edit both afterwards, and begin typing the description as soon as the title is committed.

- **+ Record** SHALL add a draft row with its title input focused; Enter SHALL save a non-empty title, and Esc SHALL discard the draft.
- Pressing Enter on the title input SHALL open the new record, unfold its **Unsorted** or folder group if it was folded, and put the caret in the new record's description.
- Clicking away from the title input SHALL save a non-empty title but SHALL NOT move focus to the description. Focus SHALL stay where the browser placed it; a control inside the records list that the save's own render replaces SHALL NOT be required to act on that click.
- **+ Record** SHALL add to **Unsorted**; a folder heading's **+** SHALL add to that folder and SHALL use the same Enter-to-description flow.
- A record added while a profile is selected SHALL join that profile; a record added with **All Records** selected SHALL belong to no profile. The new record SHALL be visible under the selected profile or folder and its description SHALL be focused after Enter.
- A record created with **Create Record…** from a manuscript selection SHALL use the same description focus and SHALL unfold its group if that group is folded.
- Clicking a record's title SHALL unfold its description; clicking the title again SHALL fold it.
- An unfolded record SHALL start with its folder, profile, and tag metadata hidden behind its **Details** control.
- The description SHALL be editable in place, multiline, and plain text: line breaks SHALL be kept, and HTML SHALL be shown as text rather than rendered.
- A record's title SHALL be editable after creation, without deleting and recreating the record.
- Changes to a title or description SHALL be saved after a short pause and SHALL still be saved when the writer leaves Records, switches tabs, or closes the book.
- A record SHALL belong to **Unsorted** or to one folder; a record whose details are shown SHALL offer a way to change its folder.
- Adding, expanding, collapsing, or editing a record SHALL NOT change the manuscript, the notes pages, the save state, or the undo history.

#### Scenario: Add a record

- **WHEN** the writer chooses + Record, types “John Silver”, and presses Enter
- **THEN** a record named “John Silver” opens, its title input is no longer active, and the caret is in its description

#### Scenario: Add a record inside a profile

- **WHEN** a profile is selected and the writer chooses + Record, types “John Silver”, and presses Enter
- **THEN** the record appears in that profile and the caret is in its description

#### Scenario: Add from a folder heading

- **WHEN** the writer chooses + beside “Silver Series”, types “Flint”, and presses Enter
- **THEN** the record is created under “Silver Series” and the caret is in its description

#### Scenario: Create a record from a selection in a folded group

- **WHEN** the writer selects a phrase, chooses Create Record…, and the record's **Unsorted** group is folded
- **THEN** the group unfolds and the caret is in the new record's description

#### Scenario: Save by clicking away

- **WHEN** the writer types a title and clicks the records search field
- **THEN** the record is saved, the search field keeps focus, and the description is not focused

#### Scenario: A folded group opens

- **WHEN** the writer adds a record to a folder group that is folded
- **THEN** the group unfolds and the new record is visible with the caret in its description

#### Scenario: Discard an empty draft

- **WHEN** the writer chooses + Record and presses Esc before typing
- **THEN** no record is added

#### Scenario: Unfold and fold

- **WHEN** the writer clicks “John Silver”
- **THEN** its description opens below the title, and its folder, profile, and tag details stay hidden until Details is chosen

#### Scenario: Edit the description

- **WHEN** the writer opens a record, types two lines about a missing leg and a parrot, and moves to another record
- **THEN** the two lines are saved and return the next time the record is opened

#### Scenario: Plain text only

- **WHEN** the writer types `<b>not bold</b>` into a description
- **THEN** the text is stored and displayed literally, not rendered as markup

#### Scenario: Change folder

- **WHEN** the writer opens a record, chooses Details, and chooses another folder for it
- **THEN** the record moves under that folder and stays there after a restart

### Requirement: Deleting a record asks first

The system SHALL delete a record only after the writer confirms it, without opening a modal dialog.

- The bin control on the right of a record SHALL ask **Delete “title”?** in the row itself, naming the record and offering **Delete** and **Cancel**.
- **Cancel** or Esc SHALL close the question and keep the record.
- **Delete** SHALL remove the record, and SHALL NOT touch any other record, folder, note, or chapter.
- The question SHALL be reachable and answerable by keyboard, and focus SHALL return to a sensible place when it closes.

#### Scenario: Cancel a deletion

- **WHEN** the writer chooses the bin on “John Silver” and then Cancel
- **THEN** the record is still there, with its description unchanged

#### Scenario: Confirm a deletion

- **WHEN** the writer chooses the bin on “John Silver”, then Delete
- **THEN** that record disappears and the other records remain

#### Scenario: Escape cancels

- **WHEN** the deletion question is open and the writer presses Esc
- **THEN** the question closes and the record remains

### Requirement: Folders group records

The system SHALL group records into one level of folders, including an **Unsorted** group for records without one.

- The records list SHALL group records under **Unsorted** and each named folder, with a count beside each heading; a heading SHALL fold and unfold its group.
- The writer SHALL be able to create a folder with a name, rename it in place, and delete it after confirmation.
- Deleting a folder SHALL move its records to **Unsorted** and SHALL NOT delete any record.
- Two folders with the same trimmed name SHALL NOT be created, and **Unsorted** SHALL be reserved.
- Folders SHALL be available in every book's Records view, because the records are shared by the library.

#### Scenario: Create a folder

- **WHEN** the writer chooses + Folder and types “The Silver Series”
- **THEN** the folder appears in the list and can hold records

#### Scenario: Delete a folder

- **WHEN** the writer deletes “The Silver Series” and confirms
- **THEN** the folder disappears and every record it held is under Unsorted

#### Scenario: Folder names

- **WHEN** the writer tries a second folder named “The Silver Series”
- **THEN** no second folder is created, and the existing one is pointed out

#### Scenario: A record in a folder

- **WHEN** the writer uses the + beside “The Silver Series”
- **THEN** the new record is created under that folder, not in Unsorted

### Requirement: Search finds records and their words

The system SHALL provide a quick search over record titles, descriptions, and tags and SHALL highlight what matched.

- A search field SHALL sit at the top of the records list in the pane; typing SHALL filter the list as the writer types, ignoring case.
- A record SHALL match when the query appears in its title, its description, or one of its active tags. Search SHALL look through every folder group of the selected profile.
- Search SHALL consider only the records of the selected profile; **All Records** SHALL search every record in the library.
- A record whose description matched SHALL unfold so the matching words are visible.
- A record whose tag matched SHALL unfold and SHALL show its details automatically so the matching tag is visible.
- After a tag match opens details, choosing **Details** to close them SHALL keep them closed for the same query; changing or clearing the query SHALL let a later match open them again.
- A record matched only by its title SHALL show its title without opening its details.
- Every match in a visible title or description SHALL be highlighted without changing the record, adding markup, or affecting what is saved.
- Clearing the field SHALL restore the grouped list of the selected profile.
- A query with no match SHALL show a short empty result naming the query, and SHALL NOT delete or hide any record permanently.
- Esc in the search field SHALL clear the query and keep the Records view open.
- The field SHALL NOT take over NEO's Find command or search the manuscript.

#### Scenario: Find a character

- **WHEN** the writer types “silver”
- **THEN** records whose title or description contains “silver” remain, others are filtered out, and each “silver” is highlighted

#### Scenario: Match in a description

- **WHEN** the query appears only in a record's description
- **THEN** that record is shown with its description unfolded and the matching words highlighted, and its details stay hidden

#### Scenario: Match in a tag

- **WHEN** the query appears only in a record's tag
- **THEN** that record is shown with its details open, its tag visible, and the others filtered out

#### Scenario: Close an auto-opened match

- **WHEN** a tag match opens a record's details, the writer closes them, and the same query remains
- **THEN** the details stay closed until the writer changes or clears the query

#### Scenario: Match in a title

- **WHEN** the query appears only in a record's title
- **THEN** that record is shown without opening its details

#### Scenario: Match outside the selected profile

- **WHEN** a profile is selected and another profile holds the only record matching the query
- **THEN** that record is not shown

#### Scenario: Clear the search

- **WHEN** the writer clears the search field
- **THEN** the grouped list of the selected profile returns

#### Scenario: No match

- **WHEN** the writer searches for “xyzzy”
- **THEN** a short message says nothing matched, and no record is removed

### Requirement: One library-wide store that merges safely

Records and folders SHALL belong to the library, not to a book, and SHALL survive two devices editing them.

- Every book SHALL show the same records and folders; opening another book SHALL NOT change them.
- The store SHALL live in one `records.json` at the library root, never in `book.json`, `library.json`, or a chapter.
- Two copies of the store SHALL merge by record and folder id. For a record, the newest title, description, and folder choice SHALL each be kept; a newer deletion SHALL win over older content.
- A deleted record or folder SHALL leave a tombstone so an older copy cannot restore it.
- A missing or unreadable store SHALL NOT be overwritten blindly; the view SHALL explain that records could not be read and SHALL leave the file untouched.
- When `records.json` exists only in iCloud, NEO SHALL ask the cloud service for it and SHALL NOT write over the placeholder. It SHALL explain the wait or failure rather than freeze.
- When a save is refused because the store is too large or unreadable, the text SHALL stay on screen, a persistent line SHALL say it was not saved and why, and no record SHALL be discarded silently. The line SHALL clear after a later save succeeds.
- A device clock that is ahead SHALL NOT make a field permanently uneditable; edit stamps further in the future than a short tolerance SHALL be treated as now when the store is read or written.
- The store SHALL be read and written through the application's own boundary; no path from the renderer SHALL choose the file.

#### Scenario: Same records in two books

- **WHEN** the writer adds “John Silver” in one book and opens Notes → Records in another
- **THEN** “John Silver” is there with the same description

#### Scenario: Two devices add records

- **WHEN** one device adds a character and another adds an item before either reads the other
- **THEN** both records exist after the stores merge

#### Scenario: Two devices edit one record

- **WHEN** one device changes the title and the other changes the description of the same record
- **THEN** both changes survive after the merge

#### Scenario: Delete on one device

- **WHEN** a record is deleted on one device and an older copy still contains it on another
- **THEN** the deletion wins and the record does not return

#### Scenario: Unreadable store

- **WHEN** `records.json` cannot be parsed
- **THEN** Records says it could not read the file, the file is left as it is, and no empty store is written over it

#### Scenario: A save is refused

- **WHEN** a record edit would push the store over its size limit, or the file cannot be read
- **THEN** the words stay on screen, a line says they were not saved, and nothing is discarded or written over the unreadable file

#### Scenario: A clock far in the future

- **WHEN** a record arrives with an edit stamp a day ahead
- **THEN** it is treated as edited now, so a later real edit on another device still wins and the field does not stay locked

#### Scenario: Records only in iCloud

- **WHEN** `records.json` is a cloud placeholder
- **THEN** NEO asks for the download, shows that the records are not available yet if it does not arrive, and does not write over the placeholder

### Requirement: Records travel with backups

The system SHALL include the library's records in both kinds of backup.

- The automatic daily zip SHALL include `records.json` when it exists.
- File → Backup Book… SHALL copy `records.json` beside the book folder in the backup.
- A records file that exists only in iCloud SHALL be named in the backup's left-out list instead of blocking the backup.
- A library with no records SHALL back up exactly as before, with no empty file invented.

#### Scenario: Daily backup

- **WHEN** the day's backup runs for a library with records
- **THEN** the zip contains `records.json` with the same records

#### Scenario: Book backup

- **WHEN** the writer chooses File → Backup Book…
- **THEN** the new backup folder contains `records.json` as well as the book's files

#### Scenario: Records in iCloud

- **WHEN** `records.json` is a cloud placeholder the cloud service will not hand over
- **THEN** the rest of the backup finishes, `_left-out-of-this-backup.txt` names the records file, and the message says the copy is incomplete

#### Scenario: No records yet

- **WHEN** no records have been created
- **THEN** both backups finish as before and no empty records file appears

### Requirement: Records never touch a book

Creating, editing, moving, searching, and deleting records SHALL NOT alter a book's words or NEO's book state.

- No chapter, `book.json`, `library.json`, notes page, sidecar, snapshot, or darling SHALL be written because of a records action.
- The manuscript, notes pages, caret, selection, save state, and structural undo stack SHALL be unchanged. Typing in a record is still typing: it empties NEO's redo stack exactly as typing anywhere does, and that is not a records side effect.
- Record titles and descriptions SHALL be displayed as text, never as HTML.
- Records SHALL work with no network connection and SHALL make no request to a server.

#### Scenario: Edit a record while writing

- **WHEN** the writer has unsaved words in a chapter, opens Records, and edits a character
- **THEN** the chapter, its save state, and the structural undo stack are exactly as they were

#### Scenario: Search does not rewrite

- **WHEN** the writer searches and clears the search
- **THEN** the record text and the saved `records.json` are unchanged by the highlighting

### Requirement: Records carry tags

A record SHALL carry zero or more free-text tags, including tags of several words, and a tag SHALL link the record to the same phrase wherever it appears in the manuscript.

- A tag SHALL be trimmed, have its inner whitespace collapsed, and be limited to 120 characters; adding SHALL accept at most 50 active tags on one record, and no two tags on a record SHALL differ only in case.
- A record SHALL be able to hold several tags, and several records SHALL be able to share a tag.
- A record whose details are shown SHALL show its tags as chips and SHALL offer a way to add one.
- A tag chip's cross SHALL ask **Remove tag “tag”?** in the record and SHALL offer Remove and Cancel; Cancel or Esc SHALL keep the tag. Removing a tag SHALL NOT edit or delete the record.
- Adding an existing tag SHALL be ignored rather than duplicated.
- A tag chip SHALL be a button; choosing it SHALL search the book for that tag (see the separate requirement).
- Tags SHALL be stored with the records, SHALL merge with the same field-level safety as records, and SHALL NOT be written to a book, chapter, or `library.json`.
- The 50-tag limit SHALL count only active tags; removing a tag SHALL free a place for another.
- Reading or merging SHALL NOT drop a live tag or a tag's removal mark to stay under the limit: two copies that together hold more than 50 active tags SHALL all survive until the writer removes one.
- A tag in a file that cannot be read, such as one longer than 120 characters, SHALL be dropped on its own; the record and its other tags SHALL be kept, not rejected.

#### Scenario: Add several tags

- **WHEN** the writer opens “John Silver”, chooses Details, and adds “Long Chen” and “Silver Series”
- **THEN** both tags appear as chips and survive a restart

#### Scenario: Add a duplicate

- **WHEN** the writer adds “long chen” to a record that already has “Long Chen”
- **THEN** no second chip appears, and the original spelling is kept

#### Scenario: Remove a tag

- **WHEN** the writer presses the cross on “Long Chen”, then Cancel, and later confirms Remove
- **THEN** the first attempt keeps the tag, the second removes only that tag, and the record and description remain

#### Scenario: A removed tag frees a place

- **WHEN** a record holds 50 active tags, the writer removes one, and then adds another
- **THEN** the new tag is accepted, and it is the 50th active tag

#### Scenario: A merge over the limit keeps every tag

- **WHEN** two devices each add 30 different tags to the same record before either reads the other
- **THEN** the merged record shows all 60 tags and no tag is dropped or lost from `records.json`

#### Scenario: A tag too long in the file

- **WHEN** `records.json` holds a record whose tag is longer than 120 characters
- **THEN** that tag is dropped, and the record, its title, its description, and its other tags stay readable and writable

#### Scenario: Tags merge

- **WHEN** one device adds “Long Chen” and another adds “Silver Series” to the same record
- **THEN** both tags exist after the stores merge

#### Scenario: Tags behind the details

- **WHEN** the writer opens a record with tags
- **THEN** no tag chip is shown until Details is chosen, and the tags and **+ Tag** appear then

### Requirement: Create or find a tagged record from a selection

Selecting a phrase in a chapter and opening the context menu SHALL offer to create a record when no record has that tag, and to find the tagged records when one does.

- The record item SHALL appear only inside an editable chapter body, only while Show More Features is on, and only for a non-empty selection of at most 120 characters that stays within one paragraph and contains no line break. A selection may be one word or several.
- The phrase SHALL be the selected text, trimmed, with inner whitespace collapsed. Case SHALL NOT decide whether a tag matches.
- With no active record carrying that tag as a tag, the item SHALL read **Create Record…**. With one or more, it SHALL read **Find Record…**; the create item SHALL NOT be offered then.
- **Create Record…** SHALL open the right-hand pane pinned to Records and create the record immediately, with the phrase as both title and first tag, unfold it, and put the caret in its description. No dialog SHALL appear.
- **Create Record…** SHALL add the new record to the profile currently selected in the open book; with **All Records** selected, the record SHALL belong to no profile.
- A phrase that cannot be stored as a tag SHALL NOT produce an untagged record; the pane SHALL say why instead.
- **Find Record…** SHALL open the right-hand pane on Records, select **All Records**, put the same phrase in the records search, and show the records carrying that tag. It SHALL NOT edit a chapter.
- Choosing **All Records** through **Find Record…** SHALL be remembered for that book on this device like any other profile choice.
- While the tags index has not loaded, neither item SHALL be offered; a Create action that meets an existing tag after loading SHALL become Find and say so rather than create a duplicate. The tag item SHALL NOT depend on the spellcheck language.
- The item SHALL appear in the native context menu and, on macOS, in the one-word Look Up popup. A single selected word SHALL keep its Look Up, Dictionary, and Thesaurus choices; a longer selection SHALL suppress only those word-only choices.
- The item SHALL NOT appear with no selection, outside a chapter body, in Simple NEO, or in Pocket.

#### Scenario: Create from a name

- **WHEN** the writer selects “Long Chen” in a chapter, right-clicks, and chooses Create Record…
- **THEN** the right pane opens on Records with a record titled “Long Chen”, tagged “Long Chen”, unfolded and ready for its description

#### Scenario: Create from a name inside a profile

- **WHEN** “Silver Series” is selected in Records, and the writer selects “Long Chen” in a chapter and chooses Create Record…
- **THEN** the new record belongs to “Silver Series” as well as carrying its tag

#### Scenario: The tag cannot be stored

- **WHEN** the writer chooses Create Record… for a phrase that no record can hold as a tag
- **THEN** no untagged record is created, and the pane says the tag was not accepted

#### Scenario: Find an existing tag

- **WHEN** a record already carries the tag “Long Chen” and the writer selects that name and right-clicks
- **THEN** the menu offers Find Record… and not Create Record…, and choosing it shows that record with “Long Chen” in the search

#### Scenario: Find ignores the selected profile

- **WHEN** another profile is selected and the writer chooses Find Record… for a tag whose record lives outside it
- **THEN** Records selects All Records and shows the tagged record instead of an empty profile

#### Scenario: Find changes what the book remembers

- **WHEN** the writer uses Find Record… in a book and later reopens that book's Records
- **THEN** All Records is selected, because Find chose it

#### Scenario: Several words

- **WHEN** the writer selects “Ice Metal Core” and creates the record
- **THEN** the title and the tag are the whole phrase, not one word of it

#### Scenario: No tag yet

- **WHEN** no record carries “North Continent”
- **THEN** the menu offers Create Record…, not Find Record…

#### Scenario: Single word on macOS

- **WHEN** the writer selects one word on macOS and the Look Up popup opens
- **THEN** it includes Create Record… or Find Record… beside Look Up, Dictionary, and Thesaurus

#### Scenario: No selection

- **WHEN** the writer right-clicks without selecting text
- **THEN** no record item appears

#### Scenario: Selection across paragraphs

- **WHEN** the selection runs over a line break or two paragraphs
- **THEN** no record item appears

#### Scenario: Index not loaded yet

- **WHEN** Records has not finished reading its tags and the writer right-clicks a selection
- **THEN** no record item appears, rather than offering a duplicate Create

#### Scenario: Simple NEO

- **WHEN** Show More Features is off
- **THEN** no record item appears in the context menu or Look Up

### Requirement: A tag searches the whole book

Choosing a tag chip SHALL show every mention of that tag in the manuscript.

- The system SHALL switch to the Manuscript, open NEO's Find bar, and fill it with the tag.
- The search SHALL be case-insensitive and SHALL find the tag across the whole manuscript, using the existing match count, highlight, and next/previous behaviour.
- It SHALL NOT edit the manuscript, the record, a chapter, `book.json`'s content, `library.json`, or any sidecar. (Core Find may remember the last position in `book.json`, as opening any tab does.)
- A tag with no occurrence SHALL show Find's zero-match state.

#### Scenario: Find every mention

- **WHEN** the writer chooses the “Long Chen” tag chip
- **THEN** the Manuscript is shown and Find is open on “Long Chen” with its matches counted across the book

#### Scenario: No mentions

- **WHEN** the tag exists only as a tag and the phrase is absent from the manuscript
- **THEN** Find opens with the tag and reports no matches

### Requirement: Optional highlight of tagged names

The system SHALL offer a status-bar toggle that softly highlights tag occurrences in the manuscript, off by default.

- The toggle SHALL appear only while Show More Features is on, a book is open, and at least one active tag exists; it SHALL be an eye control in the status bar, with its state spoken and remembered on this device.
- While on, tagged phrases in the manuscript SHALL be tinted by roughly 5% from the text, using the CSS Highlight API; the page's text, markup, save state, exports, and undo history SHALL be unchanged. At most 200 distinct tags SHALL be tinted, and a tag beyond that bound SHALL NOT be painted rather than make the page unresponsive.
- The scan SHALL run when the toggle turns on, when the tag set changes, when a book opens, and after a chapter is replaced by undo, structural undo, or a disk refresh; it SHALL NOT scan on every keystroke or every word. After typing settles in a chapter, including a new paragraph, that chapter alone SHALL be re-read. Matches SHALL be bounded across the whole book so an extreme tag cannot make the manuscript unresponsive.
- A tag SHALL match within a paragraph, across inline formatting, but SHALL NOT match across a paragraph boundary.
- Turning the toggle off SHALL remove the highlight. Simple NEO and Pocket SHALL show no toggle, and turning Show More Features off SHALL clear any tint and prevent another.
- A 100,000-word manuscript with the library's tags SHALL remain responsive; the highlight SHALL never delay typing or saving.

#### Scenario: Turn highlighting on

- **WHEN** the writer clicks the eye in the status bar
- **THEN** tagged names in the manuscript take a subtle tint and the control reads as on

#### Scenario: Turn it off

- **WHEN** the writer clicks the eye again
- **THEN** the tint disappears and the page is unchanged

#### Scenario: A new tag

- **WHEN** the writer adds a tag while highlighting is on
- **THEN** its occurrences appear after the scan, without reopening the book

#### Scenario: Undo replaces a chapter

- **WHEN** a structural undo or a disk refresh replaces a chapter while highlighting is on
- **THEN** the tint returns on the new text, not on detached old nodes

#### Scenario: Simple NEO

- **WHEN** Show More Features is off
- **THEN** the eye control is absent and no tag tint is painted

#### Scenario: Simple NEO after a tab switch

- **WHEN** highlighting was on, Show More Features is turned off, and the writer switches tabs
- **THEN** no tag tint appears and the manuscript looks untouched

#### Scenario: A new paragraph

- **WHEN** the writer presses Enter in a chapter while highlighting is on
- **THEN** that chapter is re-read on its own after typing settles, not the whole book, and not once per keystroke

#### Scenario: More tags than the bound

- **WHEN** the library holds more than 200 distinct tags
- **THEN** the first 200 are tinted, the rest are not, and the page stays responsive

### Requirement: Tag edits merge safely

Tags SHALL travel and merge with their records, so two devices add and remove tags without reviving an old tag.

- A tag addition and a tag removal SHALL each carry their own time; the newer event for that tag SHALL win, and two events with the same time SHALL resolve toward the removal.
- A removed tag SHALL leave a tombstone, so an older copy cannot bring it back.
- Tags SHALL live inside each record in the library's `records.json`; they SHALL need no second file and SHALL be carried by both existing backups automatically.
- A tag operation SHALL NOT write a chapter, `book.json`'s content, `library.json`, or any book sidecar.

#### Scenario: A removal and an addition at the same time

- **WHEN** one device removes “Long Chen” and another adds it back with the same time
- **THEN** the removal wins and the tag stays removed

#### Scenario: Re-adding a removed tag

- **WHEN** the writer removes a tag and later adds the same text again, and that copy meets an older one
- **THEN** the re-added tag survives the merge

#### Scenario: Different tags on two devices

- **WHEN** one device adds “Long Chen” and another adds “Silver Series” before either reads the other
- **THEN** the merged record has both tags

#### Scenario: Remove on one device

- **WHEN** a tag is removed on one device and an older copy still has it on another
- **THEN** the removal wins and the tag does not return

#### Scenario: Backup

- **WHEN** the day's backup runs after tags were added
- **THEN** the `records.json` in the zip holds those tags

#### Scenario: No book writes

- **WHEN** the writer adds or removes a tag while a chapter has unsaved words
- **THEN** the chapter, its save state, and the undo history are unchanged

### Requirement: Record profiles group records

The records view SHALL offer named profiles that separate records by book, series, world, or any grouping the writer chooses, while **All Records** continues to show everything.

- A profile bar SHALL sit above the records search field, with **All Records** first, the active profiles after it, and a control to create a profile.
- **All Records** SHALL remain available in every library, SHALL show every active record, and SHALL NOT be renamed or deleted.
- A profile SHALL have a trimmed name of at most 200 characters; creating or renaming one SHALL refuse a name another active profile already uses without regard to case, and **All Records** SHALL be reserved and SHALL NOT be used as a profile name.
- The writer SHALL be able to create a profile, rename it in place, and delete it after confirmation, without opening a modal dialog; renaming SHALL be reachable by keyboard, not only by a double-click.
- Deleting a profile SHALL remove only the profile: every record that belonged to it SHALL remain, with its title, description, tags, and folder unchanged.
- Profiles SHALL belong to the library, not to a book: every book SHALL offer the same profiles, and opening another book SHALL NOT change them.
- Profiles SHALL be stored with the records in `records.json` at the library root and SHALL NOT be written to a book, chapter, notes page, sidecar, `book.json`, or `library.json`.
- Profiles SHALL be distinct from folders and from manuscript tags: folders still group records inside the selected profile, and tags still link a record to words in the manuscript.

#### Scenario: Create a profile

- **WHEN** the writer chooses the create control in the profile bar and types “Silver Series”
- **THEN** the profile appears in the bar after All Records and can hold records

#### Scenario: Rename a profile

- **WHEN** the writer renames “Silver Series” to “The Silver Series” and confirms
- **THEN** the bar and every record that belongs to it show the new name

#### Scenario: Delete a profile

- **WHEN** the writer deletes “The Silver Series” and confirms
- **THEN** the profile disappears, and each of its records is still present under All Records with its description, tags, and folder

#### Scenario: Reserved name

- **WHEN** the writer tries to name a profile “all records” in any capitalisation
- **THEN** no profile is created and the bar says the name is reserved

#### Scenario: Same profiles in two books

- **WHEN** the writer creates “Silver Series” in one book and opens Records in another
- **THEN** “Silver Series” is offered there too, with the same records in it

#### Scenario: Folders and tags stay

- **WHEN** the writer opens a profile that contains a record in the folder “Characters” with the tag “Long Chen”
- **THEN** the record is still under “Characters”, still carries the tag, and the tag still finds the phrase in the manuscript

### Requirement: Choosing a profile filters the records list and its search

The writer SHALL be able to work inside one profile, seeing and searching only the records that belong to it, and the open book SHALL return to the profile the writer last used in it.

- Selecting a profile SHALL show only the active records that belong to that profile, grouped under **Unsorted** and its folders as before; **All Records** SHALL show every active record.
- A folder heading's count SHALL count the records shown in that group under the selected profile.
- The search field SHALL search within the selected profile only; with **All Records** selected it SHALL search every record as it does today.
- A profile with no records SHALL show a short empty state naming the profile and offering to add a record, and SHALL NOT delete, hide permanently, or rewrite any record.
- The bar SHALL show which profile is selected, and the selection SHALL be operable by keyboard, with Left and Right moving between entries and Home and End reaching the first and last.
- The open book SHALL remember, on this device, the profile the writer last chose in it; a book opened for the first time in this library SHALL start on **All Records**.
- The remembered choice SHALL be per book and per device and SHALL NOT be written into the library; with no book open the view SHALL use **All Records**.
- A remembered profile that no longer exists SHALL fall back to **All Records** without an error.
- Deleting the selected profile SHALL return the view to **All Records**; a profile deleted on another device SHALL do the same the next time the store is read.
- Changing the profile SHALL NOT change the manuscript, the notes, the save state, or the structural undo stack.

#### Scenario: Filter to one profile

- **WHEN** the writer chooses “Silver Series”
- **THEN** only records that belong to “Silver Series” are listed, in their folders, and records of other books are not shown

#### Scenario: Search inside a profile

- **WHEN** “Silver Series” is selected and the writer searches for “silver”
- **THEN** only matching records that belong to “Silver Series” remain, and matches in other profiles are not shown

#### Scenario: Back to all records

- **WHEN** the writer chooses All Records after working in a profile
- **THEN** every active record in the library is listed again

#### Scenario: Empty profile

- **WHEN** the writer selects a profile that holds no records
- **THEN** the pane says the profile has no records and offers to add one; no record is removed

#### Scenario: Each book remembers its profile

- **WHEN** the writer chooses “Silver Series” in one book, opens a second book, chooses “Other World” there, and returns to the first book
- **THEN** the first book opens Records on “Silver Series” and the second on “Other World”

#### Scenario: A first visit

- **WHEN** the writer opens Records in a book that has never had a profile chosen
- **THEN** All Records is selected

#### Scenario: A deleted profile was remembered

- **WHEN** the profile last chosen in a book has been deleted and the writer opens that book's Records
- **THEN** All Records is selected and no message about a missing profile is shown

#### Scenario: The selected profile is deleted

- **WHEN** the writer deletes the profile currently selected, or another device deletes it and the store is read
- **THEN** the view shows All Records and the record list is not left empty

### Requirement: A record can belong to several profiles

A record whose details are shown SHALL show the profiles it belongs to and SHALL let the writer add and remove them without duplicating the record.

- A record SHALL belong to zero or more profiles; belonging to one profile SHALL NOT keep it out of another.
- A record whose details are shown SHALL show its profiles as chips, visually separate from its manuscript tags, and SHALL offer a way to add a profile.
- Adding a profile SHALL offer the active profiles the record does not already belong to; adding one the record already belongs to SHALL be ignored rather than duplicated.
- Removing a profile chip SHALL remove only that membership; the record, its description, its tags, its folder, and its other profiles SHALL remain.
- The store SHALL cap the number of profiles and the number of profiles on one record at a fixed limit; a request past the limit SHALL be refused with a sentence, and existing memberships SHALL never be dropped merely to fit.
- A record created while a profile is selected SHALL be added to that profile; a record created with **All Records** selected SHALL belong to no profile until the writer adds it to one.
- Adding or removing a profile SHALL NOT change the record's title, description, tags, folder, or the words of any chapter.
- A record's profile memberships SHALL be saved with the store, SHALL survive a restart, and SHALL still be saved when the writer leaves Records, switches tabs, or closes the book.

#### Scenario: Belong to two profiles

- **WHEN** the writer opens a record, chooses Details, and adds both “Silver Series” and “Book Two” to it
- **THEN** the record appears when either profile is selected, and exists once

#### Scenario: Add a duplicate membership

- **WHEN** the writer tries to add “Silver Series” to a record that already belongs to it
- **THEN** no second chip appears

#### Scenario: Remove one membership

- **WHEN** the writer removes “Book Two” from a record that also belongs to “Silver Series”
- **THEN** the record leaves “Book Two”, stays in “Silver Series”, and its description and tags are unchanged

#### Scenario: New record in a selected profile

- **WHEN** “Silver Series” is selected and the writer chooses + Record and types “John Silver”
- **THEN** the new record belongs to “Silver Series” and is visible there

#### Scenario: New record in All Records

- **WHEN** All Records is selected and the writer chooses + Record and types “John Silver”
- **THEN** the record exists under All Records and belongs to no profile until the writer adds one

#### Scenario: Membership survives a restart

- **WHEN** the writer adds a record to “Silver Series” and restarts NEO
- **THEN** the record is still in “Silver Series”

#### Scenario: Profiles behind the details

- **WHEN** the writer opens a record that belongs to two profiles
- **THEN** its profile chips and **Add profile…** stay hidden until Details is chosen

### Requirement: Profiles merge safely across devices

Profiles and their memberships SHALL merge with the same safety as records, so two devices adding or naming groups cannot lose a record or a membership.

- Profiles SHALL merge by their identity. For one profile, the newest name SHALL be kept, and a deletion SHALL be final so an older copy cannot restore a deleted profile.
- Two devices that independently create profiles with the same name SHALL keep both profiles, because they have different identities; the merge SHALL NOT fold unrelated groups together by name, and the writer SHALL be able to rename or delete one.
- Profile memberships SHALL merge per profile: two devices adding different profiles to one record SHALL both survive, and a membership removed on one device SHALL not be restored by an older copy.
- Equal edit stamps for a membership SHALL resolve toward removal, so a copy cannot revive a membership the writer took away.
- A membership naming a profile the store does not hold SHALL be hidden from the list but SHALL NOT be discarded merely because the profile is absent.
- A malformed profile, or a malformed membership on a record, SHALL be dropped on its own; the record and its other profiles, tags, title, description, and folder SHALL be kept.
- A `records.json` written before profiles existed SHALL read as a store with no profiles and SHALL keep every record under All Records.
- Reusing a deleted profile's name SHALL create a new profile with a new identity; records that belonged to the deleted one SHALL NOT join the new one.

#### Scenario: Two devices add a record to different profiles

- **WHEN** one device adds a record to “Silver Series” and another adds the same record to “Book Two” before either reads the other
- **THEN** after the merge the record belongs to both profiles

#### Scenario: One device removes a membership

- **WHEN** one device removes “Book Two” from a record and another still holds the older membership
- **THEN** the removal wins and the record does not return to “Book Two”

#### Scenario: The same name on two devices

- **WHEN** one device creates “Book Two” and another creates “Book Two” before either reads the other
- **THEN** both profiles exist after the merge, each keeps its own records, and neither is renamed or deleted automatically

#### Scenario: A profile deleted on one device

- **WHEN** one device deletes “Book Two” and another still has it with records in it
- **THEN** “Book Two” stays deleted, and its records remain in All Records and in their other profiles

#### Scenario: An old records file

- **WHEN** `records.json` was written before profiles existed
- **THEN** every record opens under All Records with no error, and no profile is invented

#### Scenario: A damaged profile

- **WHEN** a profile in the file has no usable identity or a name over the cap
- **THEN** that profile is dropped, and its records keep their titles, descriptions, tags, folders, and other profiles

#### Scenario: Recreating a deleted profile

- **WHEN** the writer deletes “Book Two” and later creates a profile with the same name
- **THEN** the new “Book Two” is empty and does not inherit the deleted profile's records

### Requirement: Record details start hidden

An expanded record SHALL show its title and description, and SHALL keep its folder, profile, and tag metadata behind one disclosure until the writer asks for it.

- Opening a record SHALL show the description, the edit surface for the description, and one **Details** control; the folder selector, profile chips, profile add control, tag chips, and tag add control SHALL be hidden.
- The **Details** control SHALL be a button with an expanded/collapsed state, operable with Enter or Space, and SHALL name what it reveals rather than relying on a chevron alone.
- Choosing **Details** SHALL reveal the metadata row; choosing it again SHALL hide it.
- An expanded record SHALL offer **Details** even when it has no folder, profile, or tag, so the writer can add them.
- The open or closed state of the metadata row SHALL be for this view only: folding the record, reopening it, leaving Records and returning, or restarting NEO SHALL show it hidden again unless a tag search is currently matching the record, in which case the separate search rule opens it. It SHALL NOT be stored in `records.json`, `library.json`, `book.json`, or this device's `localStorage`.
- Hidden metadata SHALL NOT be focusable by Tab and SHALL NOT be read as part of the card.
- Showing or hiding details SHALL NOT edit the record, change the manuscript, change the save state, or add a structural undo step.

#### Scenario: Details start hidden

- **WHEN** the writer opens “John Silver”, which has a folder, two profiles, and three tags
- **THEN** the card shows its title, its description, and a Details control, and none of the folder, profile, or tag controls are visible

#### Scenario: Show and hide details

- **WHEN** the writer chooses Details, then chooses it again
- **THEN** the folder, profile, and tag controls appear and then disappear, while the title and description stay visible

#### Scenario: Reopening forgets the details

- **WHEN** the writer shows Details, folds the record, and opens it again with no search running
- **THEN** the details are hidden again

#### Scenario: Leaving Records forgets the details

- **WHEN** the writer shows Details, switches to Notes, and returns to Records
- **THEN** every record's details are hidden

#### Scenario: A new record starts hidden

- **WHEN** the writer creates a record and it opens for its description
- **THEN** its details start hidden and the description is ready to edit

#### Scenario: A record without metadata

- **WHEN** the writer opens a record with no folder, profiles, or tags
- **THEN** the Details control is still offered, and choosing it reveals the controls that add them

#### Scenario: Nothing is persisted

- **WHEN** the writer shows Details and restarts NEO
- **THEN** every record opens with details hidden, and no file or device setting was written by the disclosure

#### Scenario: Keyboard

- **WHEN** the Details control has focus and the writer presses Enter or Space
- **THEN** the metadata row opens or closes, and focus stays on the control

### Requirement: Records carry a hidden last-modified time

A record SHALL keep a last-modified timestamp without showing it in the Records card.

- A record SHALL store `modifiedAt` as epoch milliseconds. It SHALL NOT be displayed as a field, badge, tooltip, or sort label in the Records view.
- Creating a record SHALL set `modifiedAt` to the creation time.
- Changing a record's title, description, folder, tags, or profiles SHALL set `modifiedAt` to that change's time.
- Opening or folding a record, choosing **Details**, searching, filtering by profile, highlighting a tag, or reading the store SHALL NOT change `modifiedAt`.
- A record written before the field exists SHALL derive `modifiedAt` from the newest stamp it already carries: title, description, folder, tag events, profile events, or creation. With none of those, it SHALL use its creation time; with no stamps at all, zero.
- Merging two copies of a record SHALL keep the larger `modifiedAt`, so an older copy cannot move a record backward.
- The field SHALL live inside `records.json`; the format and existing record fields SHALL NOT change, and the timestamp SHALL NOT be written to `book.json`, `library.json`, a chapter, or the UI.

#### Scenario: A new record is fresh

- **WHEN** the writer creates “John Silver”
- **THEN** the record stores a `modifiedAt` equal to its creation time and no date appears in the card

#### Scenario: An edit refreshes the time

- **WHEN** the writer changes the description, title, folder, a tag, or a profile on a record
- **THEN** its `modifiedAt` becomes the time of that change

#### Scenario: Viewing does not refresh

- **WHEN** the writer opens a record, chooses Details, searches, or selects a profile
- **THEN** no record's `modifiedAt` changes

#### Scenario: An old record derives a time

- **WHEN** a record from before this field has a description stamp newer than its title and creation stamps
- **THEN** its derived `modifiedAt` is that description time

#### Scenario: Merge keeps the newer time

- **WHEN** one copy of a record has an older `modifiedAt` and another a newer one
- **THEN** the merged record keeps the newer time

#### Scenario: The date stays hidden

- **WHEN** the writer inspects or expands any record
- **THEN** no modified date or timestamp is shown in the Records pane

### Requirement: Record groups show the newest changes first

Within each folder group and **Unsorted**, the Records list SHALL order records by last modification, newest first.

- **Unsorted** SHALL stay the first group; named folder headings SHALL keep their alphabetical order. Only the records inside each group are reordered.
- For records with the same `modifiedAt`, title SHALL break the tie (then record id).
- A newly created or newly edited record SHALL move to the top of its group when the list next renders, unless another record shares the same `modifiedAt`, where the title tie applies. Typing in a description SHALL NOT reorder rows under the caret mid-keystroke.
- A search or a selected profile SHALL keep newest-first order among the records it shows.
- Reordering SHALL NOT change any record's title, description, folder, profiles, tags, `modifiedAt`, or the words of a chapter.

#### Scenario: Newest first

- **WHEN** “Flint” was modified after “John Silver”
- **THEN** “Flint” is listed above “John Silver” in the same folder group

#### Scenario: An edit moves a record up

- **WHEN** the writer edits “John Silver” in **Unsorted** after “Flint” was last changed, then leaves the field or the list renders
- **THEN** “John Silver” moves above “Flint” in **Unsorted**

#### Scenario: A new record is on top

- **WHEN** the writer creates a record in a folder that already holds records and no existing record has the same `modifiedAt`
- **THEN** the new record is the first record under that folder heading

#### Scenario: Equal times fall back to title

- **WHEN** two records have the same `modifiedAt`
- **THEN** the one whose title sorts first is listed first

#### Scenario: Folder order is unchanged

- **WHEN** records inside “Characters” and “Items” are reordered
- **THEN** **Unsorted** stays first and the named folder headings keep their alphabetical order

#### Scenario: Search keeps the order

- **WHEN** the writer searches within a group
- **THEN** matching records stay newest-modified first

#### Scenario: Profile filter keeps the order

- **WHEN** a profile is selected
- **THEN** the records it shows stay newest-modified first inside each group
