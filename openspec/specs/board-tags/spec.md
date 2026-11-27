# board-tags Specification

## Purpose

Lets people who can open a board label its tasks with colored tags that are shared across that board.

## Requirements

### Requirement: Tag belongs to a board
A tag SHALL belong to one board and SHALL have one title and one color. Tasks on that board that use the tag SHALL share that color. After trimming, a title SHALL be unique on that board. Comparison SHALL be case-sensitive.

#### Scenario: Two tasks share a color
- **WHEN** a user saves the same tag on two tasks
- **THEN** both cards show that tag in the same color

#### Scenario: Same letters, different case
- **WHEN** a board has a tag titled «Баг» and the user enters «баг» as a new tag and saves
- **THEN** the board has both tags

#### Scenario: Repeated title
- **WHEN** a board has a tag titled «Баг» and the user enters « Баг »
- **THEN** that existing tag is selected and a second tag is not created

### Requirement: Tag order
Tags on a card, in the view, in the editor, and in the overflow tooltip SHALL appear in the order the tags were created, oldest first.

#### Scenario: Older tag is first
- **WHEN** a task has two tags and the second was created later
- **THEN** the older tag is shown first

### Requirement: Tag chip
A tag SHALL be shown as a chip with a border in its color and a background of the same color at 20% opacity.

#### Scenario: Chip uses the tag color
- **WHEN** a task shows a tag
- **THEN** that chip has a border in the tag's color and a background of that color at 20% opacity

### Requirement: Tags on the card
A task card SHALL show that task's tags on one line under the assignee. A task with no tags SHALL show no tag line.

#### Scenario: Tags under the assignee
- **WHEN** a task has tags
- **THEN** the card shows those chips on one line under the assignee

#### Scenario: No tags
- **WHEN** a task has no tags
- **THEN** the card shows no tag line

### Requirement: Tag overflow
When the tag line cannot fit every chip, the line SHALL end with «…». Hovering «…» SHALL list every tag on that task, each with its color.

#### Scenario: Too many tags
- **WHEN** a task has more tags than fit on one line of the card
- **THEN** the line ends with «…», and hovering «…» lists every tag on that task with its color

### Requirement: Tags beside the description
The view SHALL show the task's tags to the right of the description, as chips, with no color control. The title, the assignee, and the description SHALL stay in their current order.

#### Scenario: View shows tags
- **WHEN** a user opens a task that has tags
- **THEN** the tags appear to the right of the description and have no fill icon

### Requirement: Tag editor
The create form and the edit form SHALL show «Теги» to the right of «Описание». «Теги» SHALL be a multiselect that accepts typed text. When the dialog is narrower than 640px, «Теги» SHALL sit under «Описание».

#### Scenario: Editor sits beside the description
- **WHEN** a user opens the edit form in a dialog at least 640px wide
- **THEN** «Теги» is to the right of «Описание»

#### Scenario: Narrow dialog stacks the tags
- **WHEN** a user opens the edit form in a dialog narrower than 640px
- **THEN** «Теги» is under «Описание»

### Requirement: Blank tag title
An empty or whitespace title SHALL add no tag.

#### Scenario: Blank tag
- **WHEN** the user enters a tag title that is empty after trimming
- **THEN** the tag list is unchanged

### Requirement: New tag
A title that matches no tag on the board SHALL add a draft tag with a random fully saturated color and SHALL select it.

#### Scenario: New title
- **WHEN** the user enters «Релиз» and the board has no tag with that title
- **THEN** «Релиз» is selected and its color is fully saturated

### Requirement: Hue wheel
Each tag in the editor, both selected chips and rows in the list, SHALL have a fill icon. Activating it SHALL open a hue wheel with that tag's color marked. Every color on the wheel SHALL be fully saturated, and the wheel SHALL offer no saturation control.

#### Scenario: Wheel marks the current color
- **WHEN** the user activates the fill icon of a tag
- **THEN** a hue wheel opens with that tag's color marked, every color on the wheel is fully saturated, and there is no saturation control

### Requirement: Draft until save
A new tag, a color change, and the set of tags on the task SHALL be stored only when the user activates «Добавить» or «Сохранить», together with the title, the description, and the assignee. «Отменить» and dismissing the form SHALL store none of them.

#### Scenario: Cancel discards a new tag
- **WHEN** the user adds a new tag and activates «Отменить»
- **THEN** the board has no such tag and the task is unchanged

#### Scenario: Dismiss discards a color change
- **WHEN** the user changes a tag's color and dismisses the form
- **THEN** the tag keeps its previous color

#### Scenario: Save stores the tag
- **WHEN** the user adds a new tag and activates «Сохранить»
- **THEN** the view and the card show that tag

#### Scenario: Create stores the tag
- **WHEN** the user adds a new tag on «Новая задача» and activates «Добавить»
- **THEN** the new card shows that tag

### Requirement: Shared color
Saving a color change SHALL show that color on every task of the board that uses the tag, including when the task being saved no longer uses it.

#### Scenario: Both cards change color
- **WHEN** a tag is on two tasks and the user changes its color and saves
- **THEN** both cards show the new color

#### Scenario: Color remains after unlink
- **WHEN** the user changes a tag's color, removes that tag from this task, and saves
- **THEN** another task that still uses the tag shows the new color, and this task does not show the tag

### Requirement: Unlink keeps the tag
Removing an existing tag from a task SHALL unlink it from that task and SHALL NOT delete it from the board. Removing a tag that exists only in the current draft SHALL drop it, and saving SHALL NOT create it.

#### Scenario: Existing tag stays on the board
- **WHEN** the user removes an existing tag from a task and saves
- **THEN** that task no longer shows the tag, and the tag can still be selected on another task

#### Scenario: Draft tag is dropped
- **WHEN** the user adds a new tag, removes its chip, and saves
- **THEN** the board does not have that tag

### Requirement: Who may edit tags
The board author and every member SHALL be able to set tags through the create and edit forms. A user who cannot open the board SHALL NOT change tags.

#### Scenario: Member saves a tag
- **WHEN** a member saves a new tag on a task they did not create
- **THEN** that task shows the tag

#### Scenario: No access
- **WHEN** a user who cannot open the board submits a tag change
- **THEN** nothing is written

### Requirement: Foreign tag
A tag that belongs to another board SHALL be refused. The refusal SHALL write nothing, including the task's title, description, and assignee.

#### Scenario: Tag from another board
- **WHEN** a save names a tag from another board
- **THEN** the task is unchanged and that tag is not linked
