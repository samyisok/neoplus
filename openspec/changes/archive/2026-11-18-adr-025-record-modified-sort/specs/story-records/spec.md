# Spec Delta

## ADDED Requirements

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
