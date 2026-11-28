# Spec Delta

## ADDED Requirements

### Requirement: The entry shows the viewed word's forms with one use each

The AI Dictionary entry SHALL show the forms of the candidate word the writer is reading, so a writer who looked up an inflected word can see the word it belongs to.

- The Forms section SHALL appear in the entry for the candidate on screen, under that candidate's senses and examples.
- With several candidates the section SHALL belong to the candidate the writer chose; no forms SHALL be requested for a candidate that was never viewed.
- With exactly one candidate, the entry SHALL open directly and its forms SHALL begin loading without another choice.
- The section SHALL list the candidate's own spelling first, labelled for its part of speech (`base` for a verb, `singular` for a noun, `positive` for an adjective or adverb), followed by the further forms the model returns. When the candidate has more than one part of speech, its own spelling SHALL be labelled `base`.
- A verb SHALL list its third-person singular, past, past participle and present participle when the word has them; a noun SHALL list its plural when it has one; an adjective or adverb SHALL list its comparative and superlative when it has them. A form that does not exist for that word SHALL be absent rather than shown empty.
- A word with more than one spelling for the same form (for example `sneaked` and `snuck`) SHALL list both.
- Every form SHALL carry a grammar label, and one short example sentence when the answer provides one. A form returned without an example SHALL still be listed.
- Every form SHALL belong to the candidate's part of speech. A form whose part of speech is not one of the candidate's senses SHALL be dropped.
- At most twelve forms from the answer SHALL be listed for one candidate, in the order the answer gives them, in addition to the candidate's own spelling. Repeated labels with the same word SHALL be listed once.
- A form, its label, and its example are display-only: choosing one SHALL NOT insert text, start another lookup, or open another window.
- While the forms are pending the section SHALL say the forms are loading. A forms failure SHALL replace only that line with a short message and a **Try again** control, and the candidate's definitions, synonyms, and examples SHALL stay on screen.
- A candidate whose forms already loaded in the same window SHALL show them again without another request when the writer returns to it.
- If no further forms are known, the section SHALL still show the candidate's own spelling and a short line saying no other forms were found.
- Every form, label, and example SHALL be rendered as text, never as markup.
- The Forms section SHALL NOT appear while the answer for the candidate's senses is still pending, and SHALL NOT appear for a candidate that has no usable sense.

#### Scenario: Verb forms

- **WHEN** the writer looks up “fell” and the single candidate is the verb “fall”
- **THEN** the entry shows the verb's senses and a Forms section listing “fall”, “falls”, “fell”, “fallen”, and “falling”
- **AND** each listed form carries an example sentence using that form

#### Scenario: Two spellings for one form

- **WHEN** the writer looks up “snuck” and the candidate is the verb “sneak”
- **THEN** the Forms section lists both “sneaked” and “snuck” as its past form

#### Scenario: Several candidates

- **WHEN** the lookup returns “receive”, “relieve”, and “recipe”
- **THEN** the window lists the three candidates first
- **AND** forms load only after the writer chooses one of them

#### Scenario: A failed forms request

- **WHEN** the definitions arrived but the forms request cannot be completed
- **THEN** the entry keeps its definitions, synonyms, and examples
- **AND** the Forms section says the forms could not be loaded and offers Try again

#### Scenario: Returning to a candidate

- **WHEN** the writer reads a candidate's forms, goes back to the candidate list, and chooses the same candidate again
- **THEN** its forms appear without another request

#### Scenario: A word with no other forms

- **WHEN** the model returns no further forms for the candidate
- **THEN** the Forms section shows the candidate's own spelling and says no other forms were found

#### Scenario: Markup in a form

- **WHEN** a form or example contains `<i>` or an HTML entity
- **THEN** the window shows those characters literally and creates no element from them

### Requirement: The forms answer is one extra local request and is validated

The system SHALL ask the configured local model for the viewed candidate's forms in one additional loopback request, separate from the definitions request.

- The forms request SHALL be made only after a candidate's senses have been shown, and only for that candidate.
- With Show More Features off, no forms request SHALL be made and no Forms section SHALL exist.
- The request SHALL reuse the lookup session that the definitions request opened; it SHALL NOT open a second session, read the key again into the page, or add an IPC channel.
- The request SHALL use the same endpoint rule as the definitions request, with no redirects followed and no relaxed TLS verification.
- The request SHALL carry the candidate word, its part of speech, and its first definition, and SHALL NOT carry the selected word's paragraph, its neighbouring paragraphs, the chapter, or any other manuscript text.
- The request SHALL use NEO's own forms prompt. A writer's stored AI Dictionary prompt SHALL continue to govern definitions only, so a prompt written for senses cannot change the forms answer.
- The answer SHALL be requested as one JSON object per line with no prose and no code fence, each object holding:
  - `word`: the inflected form, one word, hyphenated forms allowed;
  - `label`: the grammar label, such as `past` or `plural`;
  - `pos`: one of `noun`, `verb`, `adjective`, `adverb` (or `adj` / `adv`);
  - `example`: optional, one short sentence using the form.
- A line without a usable `word`, `label`, or recognised part of speech SHALL be dropped. A form word SHALL be at most 40 characters and one word, a label at most 40 characters, and an example at most 300 characters.
- A form whose part of speech is not among the candidate's parts of speech SHALL be dropped.
- The single line `NONE` SHALL mean that the word has no further forms.
- An empty answer, an unreadable answer, or one with no usable line SHALL be retried once in silence. If the retry is also unusable, the Forms section SHALL show its short message and **Try again** and SHALL NOT keep the definitions hidden.
- The raw answer SHALL NOT reach the window; only the validated forms SHALL.
- Every failure SHALL carry a fixed reason. A log entry SHALL NOT contain the word, the definition, the endpoint, the key, or the prompt.
- A request in flight SHALL be discarded when the window closes, the writer leaves the candidate, or Show More Features is turned off; a late answer SHALL NOT fill another candidate's section.

#### Scenario: Only the viewed candidate is asked for

- **WHEN** the definitions answer offers four candidates and the writer opens one
- **THEN** one forms request is made, carrying that candidate's word, part of speech, and first definition

#### Scenario: No manuscript text in the forms request

- **WHEN** a forms request is made for “fell”
- **THEN** it carries the candidate word, its part of speech, and its first definition, and none of the story's paragraphs

#### Scenario: An unreadable forms answer

- **WHEN** the model answers the forms request with prose
- **THEN** the system asks once more, and if the second answer is also prose the Forms section says the forms could not be read and offers Try again

#### Scenario: A form for another part of speech

- **WHEN** the candidate is a noun and the answer includes a form whose `pos` is `verb`
- **THEN** that form is not listed

#### Scenario: Closed while the forms are pending

- **WHEN** the writer closes the window before the forms answer arrives
- **THEN** no Forms section appears, and the late answer changes nothing on the page

#### Scenario: A failed forms request writes nothing

- **WHEN** the forms request cannot be completed
- **THEN** no chapter, notes page, footnote, sidecar, `book.json`, `library.json`, snapshot, or History entry is written

## MODIFIED Requirements

### Requirement: AI Dictionary never writes the book

The system SHALL treat the lookup as read-only with respect to the book and the library.

- Capturing, requesting, retrying, showing candidates, showing a definition, showing a word's forms, and closing SHALL NOT modify any chapter, notes page, footnote, sidecar, `book.json`, `library.json`, snapshot, or Darling.
- A completed lookup SHALL NOT add a History entry, because no replacement was made.
- No candidate, definition, synonym, example, form, or form label SHALL be inserted into the manuscript.
- The endpoint, key, prompt, selected word, and context paragraphs SHALL never appear in the application log or in the window's error text; a log entry SHALL carry a fixed reason only.
- A form word, its label, and its example SHALL never appear in the application log or in the window's error text.

#### Scenario: Read a definition and close

- **WHEN** the writer opens AI Dictionary… for a word, reads the entry, and closes the window
- **THEN** the chapter's HTML is byte-for-byte unchanged and the undo history is as it was before the lookup

#### Scenario: Read the forms and close

- **WHEN** the writer opens AI Dictionary…, reads a candidate's forms, and closes the window
- **THEN** the chapter's HTML is byte-for-byte unchanged and the undo history is as it was before the lookup

#### Scenario: A failed lookup

- **WHEN** the local model cannot be reached
- **THEN** the window shows the fixed sentence for that failure and no manuscript or library file is written
