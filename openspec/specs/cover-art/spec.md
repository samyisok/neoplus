# cover-art Specification

## Purpose
Keeps the shelf's automatic cover and optional painted covers quiet enough that
neither interrupts a writer in the middle of a sentence.

## Requirements

### Requirement: Automatic cover painting does not prompt

The system SHALL keep automatic cover painting in the background and SHALL NOT
interrupt the writer when a story crosses the thousand-word mark.

- At 1,000 words of story text, the system SHALL NOT show a toast, modal,
  notification, or other prompt about painting a cover, adding an API key, or
  opening Cover Art.
- When automatic painting is on and a provider key is saved, the system MAY start
  a painting in the background. Typing, caret position, selection, scroll
  position, and focus SHALL NOT change because of the start or completion of that
  painting.
- When no provider key is saved, or automatic painting is off, crossing the mark
  SHALL produce no visible message and SHALL NOT write `library.json` merely to
  remember that a prompt was shown.
- The automatic abstract shelf cover SHALL remain available and unchanged.
- Crossing the mark SHALL NOT change any Cover Art setting.
- A book that was already past the mark when this behavior shipped SHALL NOT
  show the prompt when opened or edited.

#### Scenario: A keyless story crosses 1,000 words

- **WHEN** a story with no cover-art provider key passes 1,000 words
- **THEN** no prompt appears and no library setting is written for the threshold

#### Scenario: A keyed story crosses 1,000 words

- **WHEN** automatic painting is on and a provider key is saved, and the story passes 1,000 words
- **THEN** painting starts in the background and the page's text, caret, selection, scroll, and focus stay as they were

#### Scenario: Automatic painting is off

- **WHEN** the writer has turned off **paint at 1,000 words** and the story passes the mark
- **THEN** no request is made and no prompt appears

### Requirement: Manual cover controls remain available

The system SHALL keep the writer's explicit cover actions and existing covers.

- In full NEO with Show More Features on, File → Cover Art… SHALL still open with
  the provider, key, models, quality, and **paint at 1,000 words** controls.
- Where that menu is shown, the shelf's **Paint a cover from the text** action
  SHALL still paint a cover on request.
- Existing abstract and painted covers SHALL still show on the shelf, and exports
  SHALL still leave paintings out.
- Simple NEO SHALL keep its current cover behavior and SHALL NOT gain a new
  prompt.
- Removing the automatic prompt SHALL NOT require the writer to reconfigure a
  provider or key that is already saved.

#### Scenario: The writer asks for a painting

- **WHEN** the writer chooses **Paint a cover from the text** from a book's shelf menu in full NEO
- **THEN** the painting runs as it did before, with no new confirmation step

#### Scenario: An existing cover

- **WHEN** a book already shows an abstract or painted cover and the writer opens it
- **THEN** the cover stays exactly as it was
