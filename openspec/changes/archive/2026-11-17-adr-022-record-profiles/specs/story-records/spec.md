# Spec Delta

## ADDED Requirements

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

An expanded record SHALL show the profiles it belongs to and SHALL let the writer add and remove them without duplicating the record.

- A record SHALL belong to zero or more profiles; belonging to one profile SHALL NOT keep it out of another.
- An expanded record SHALL show its profiles as chips, visually separate from its manuscript tags, and SHALL offer a way to add a profile.
- Adding a profile SHALL offer the active profiles the record does not already belong to; adding one the record already belongs to SHALL be ignored rather than duplicated.
- Removing a profile chip SHALL remove only that membership; the record, its description, its tags, its folder, and its other profiles SHALL remain.
- The store SHALL cap the number of profiles and the number of profiles on one record at a fixed limit; a request past the limit SHALL be refused with a sentence, and existing memberships SHALL never be dropped merely to fit.
- A record created while a profile is selected SHALL be added to that profile; a record created with **All Records** selected SHALL belong to no profile until the writer adds it to one.
- Adding or removing a profile SHALL NOT change the record's title, description, tags, folder, or the words of any chapter.
- A record's profile memberships SHALL be saved with the store, SHALL survive a restart, and SHALL still be saved when the writer leaves Records, switches tabs, or closes the book.

#### Scenario: Belong to two profiles

- **WHEN** the writer opens a record and adds both “Silver Series” and “Book Two” to it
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

## MODIFIED Requirements

### Requirement: Adding and editing a record

The system SHALL let the writer add a record with a title and a multiline plain-text description, and edit both afterwards.

- **+ Record** SHALL add a draft row with its title input focused; Enter SHALL save a non-empty title, and Esc SHALL discard the draft.
- **+ Record** SHALL add to **Unsorted**; a folder heading's **+** SHALL add to that folder.
- A record added while a profile is selected SHALL join that profile; a record added with **All Records** selected SHALL belong to no profile.
- Clicking a record's title SHALL unfold its description; clicking the title again SHALL fold it.
- The description SHALL be editable in place, multiline, and plain text: line breaks SHALL be kept, and HTML SHALL be shown as text rather than rendered.
- A record's title SHALL be editable after creation, without deleting and recreating the record.
- Changes to a title or description SHALL be saved after a short pause and SHALL still be saved when the writer leaves Records, switches tabs, or closes the book.
- A record SHALL belong to **Unsorted** or to one folder; an expanded record SHALL offer a way to change its folder.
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
- **THEN** its description opens below the title; clicking the title again closes it

#### Scenario: Edit the description

- **WHEN** the writer opens a record, types two lines about a missing leg and a parrot, and moves to another record
- **THEN** the two lines are saved and return the next time the record is opened

#### Scenario: Plain text only

- **WHEN** the writer types `<b>not bold</b>` into a description
- **THEN** the text is stored and displayed literally, not rendered as markup

#### Scenario: Change folder

- **WHEN** the writer opens a record and chooses another folder for it
- **THEN** the record moves under that folder and stays there after a restart

### Requirement: Search finds records and their words

The system SHALL provide a quick search over record titles, descriptions, and tags and SHALL highlight what matched.

- A search field SHALL sit at the top of the records list in the pane; typing SHALL filter the list as the writer types, ignoring case.
- A record SHALL match when the query appears in its title, its description, or one of its active tags. Search SHALL look through every folder group of the selected profile.
- Search SHALL consider only the records of the selected profile; **All Records** SHALL search every record in the library.
- A record whose description or tag matched SHALL unfold so the matching words or tag are visible, and SHALL show which folder it belongs to.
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
- **THEN** that record is shown with its description unfolded and the matching words highlighted

#### Scenario: Match in a tag

- **WHEN** the query appears only in a record's tag
- **THEN** that record is shown with its tag visible and the others filtered out

#### Scenario: Match outside the selected profile

- **WHEN** a profile is selected and another profile holds the only record matching the query
- **THEN** that record is not shown

#### Scenario: Clear the search

- **WHEN** the writer clears the search field
- **THEN** the grouped list of the selected profile returns

#### Scenario: No match

- **WHEN** the writer searches for “xyzzy”
- **THEN** a short message says nothing matched, and no record is removed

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
