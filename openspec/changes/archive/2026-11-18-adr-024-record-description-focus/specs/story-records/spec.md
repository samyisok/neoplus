# Spec Delta

## MODIFIED Requirements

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
