# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Adding and editing a record

The system SHALL let the writer add a record with a title and a multiline plain-text description, and edit both afterwards.

- **+ Record** SHALL add a draft row with its title input focused; Enter SHALL save a non-empty title, and Esc SHALL discard the draft.
- **+ Record** SHALL add to **Unsorted**; a folder heading's **+** SHALL add to that folder.
- A record added while a profile is selected SHALL join that profile; a record added with **All Records** selected SHALL belong to no profile.
- Clicking a record's title SHALL unfold its description; clicking the title again SHALL fold it.
- An unfolded record SHALL start with its folder, profile, and tag metadata hidden behind its **Details** control.
- The description SHALL be editable in place, multiline, and plain text: line breaks SHALL be kept, and HTML SHALL be shown as text rather than rendered.
- A record's title SHALL be editable after creation, without deleting and recreating the record.
- Changes to a title or description SHALL be saved after a short pause and SHALL still be saved when the writer leaves Records, switches tabs, or closes the book.
- A record SHALL belong to **Unsorted** or to one folder; a record whose details are shown SHALL offer a way to change its folder.
- Adding, expanding, collapsing, or editing a record SHALL NOT change the manuscript, the notes pages, the save state, or the undo history.

#### Scenario: Add a record

- **WHEN** the writer chooses + Record, types “John Silver”, and presses Enter
- **THEN** a one-line record named “John Silver” appears and its title input is no longer active

#### Scenario: Add a record inside a profile

- **WHEN** a profile is selected and the writer chooses + Record, types “John Silver”, and presses Enter
- **THEN** the record appears in that profile and its title input is no longer active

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
