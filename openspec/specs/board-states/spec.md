# board-states Specification

## Purpose

Shows a board's states as ordered columns and lets the author add a state from the board header.

## Requirements

### Requirement: State columns
The area under the board header SHALL show one column for each state of that board, ordered by ascending integer value. Each column SHALL show that state's title at the top and SHALL have the same fixed width. A column SHALL NOT grow or shrink to fill the row. The column body SHALL show no tasks and no tags.

#### Scenario: Columns follow value
- **WHEN** a signed-in user opens an accessible board whose states have values 1 and 2
- **THEN** the column titled with value 1 is left of the column titled with value 2, each title is at the top of its column, and neither column shows a task or a tag

#### Scenario: No states
- **WHEN** a signed-in user opens an accessible board that has no states
- **THEN** that area shows no columns

#### Scenario: Member sees the same columns
- **WHEN** a member who did not author the board opens it
- **THEN** that member sees the same columns, in the same order, as the author

### Requirement: Horizontal column scroll
When the columns are wider than the content area, that area SHALL scroll horizontally. The sidebar SHALL stay in place. The board header SHALL stay in place, including the author's add control when it is shown.

#### Scenario: Many columns
- **WHEN** an accessible board has more columns than fit in the content area
- **THEN** the column area scrolls horizontally, the sidebar does not move with it, and the board header does not move with it

### Requirement: Author add control
The board header SHALL show a «+» control on the right only when the signed-in user authored that board. The control's tooltip SHALL be «Добавить состояние». A member who did not author the board SHALL NOT see the control. The control SHALL NOT be shown when the board's author is the sentinel deleted account.

#### Scenario: Author sees the control
- **WHEN** the author opens their board
- **THEN** the board header shows «+» on the right, and its tooltip is «Добавить состояние»

#### Scenario: Member has no control
- **WHEN** a member who did not author the board opens it
- **THEN** the board header has no «+» control

### Requirement: Add dialog
Activating «+» SHALL open a dialog titled «Добавить состояние» with an empty title field, «Добавить», and «Отменить». Opening the dialog SHALL NOT create a state. «Отменить» and dismissing the dialog SHALL close it, discard the typed title, and create no state.

#### Scenario: Dialog opens empty
- **WHEN** the author activates «+»
- **THEN** the dialog title is «Добавить состояние», the title field is empty, «Добавить» and «Отменить» are available, and no state exists yet

#### Scenario: Cancel discards the title
- **WHEN** the author types a title and activates «Отменить»
- **THEN** the dialog closes and no state is created

### Requirement: New state appends
«Добавить» and Enter in the title field SHALL store the trimmed title on that board. The stored value SHALL be an integer one greater than the highest value already on that board, or 1 when the board has no states. Two states of one board SHALL NOT share a value. The dialog SHALL close, and the new column SHALL appear at the right.

#### Scenario: First state
- **WHEN** the author confirms the title "Сделать" on a board with no states
- **THEN** the board has one state titled "Сделать" with value 1, and that column is shown

#### Scenario: Next state
- **WHEN** the author confirms a second title on a board whose highest value is 1
- **THEN** the new state has value 2 and its column is to the right of the existing column

#### Scenario: Surrounding spaces are removed
- **WHEN** the author confirms the title " Сделать "
- **THEN** the stored title is "Сделать"

#### Scenario: Enter adds
- **WHEN** the author presses Enter in the title field with the title "Сделать"
- **THEN** the state is created the same way as activating «Добавить»

### Requirement: Blank title is refused
A title that is empty after trimming SHALL be refused. The dialog SHALL stay open, the refusal «Введите название» SHALL be shown under the field, and no state SHALL be created.

#### Scenario: Empty title
- **WHEN** the author confirms an empty title
- **THEN** the dialog stays open, «Введите название» is shown under the field, and no state is created

#### Scenario: Whitespace title
- **WHEN** the author confirms a title made only of spaces
- **THEN** the dialog stays open, «Введите название» is shown under the field, and no state is created

### Requirement: Duplicate title is refused
A title that, after trimming, equals another state title on the same board SHALL be refused. The comparison SHALL keep letter case. The dialog SHALL stay open, the refusal «Состояние с таким названием уже есть» SHALL be shown under the field, and no state SHALL be created.

#### Scenario: Same title
- **WHEN** the author confirms a title that matches an existing state on that board
- **THEN** the dialog stays open, «Состояние с таким названием уже есть» is shown under the field, and no state is created

#### Scenario: Different case is allowed
- **WHEN** the board has a state titled "Готово" and the author confirms "готово"
- **THEN** a second state titled "готово" is created

#### Scenario: Surrounding spaces still match
- **WHEN** the board has a state titled "Сделать" and the author confirms " Сделать "
- **THEN** no state is created and the duplicate refusal is shown under the field

### Requirement: Only the author can add
A user who did not author the board SHALL NOT be able to add a state, including a member of that board. The refusal SHALL be «Нет доступа», and no state SHALL be created. A signed-out visitor SHALL be sent to the login page and SHALL NOT create a state.

#### Scenario: Member request
- **WHEN** a member who did not author the board requests a new state
- **THEN** no state is created and the refusal is «Нет доступа»

#### Scenario: No access
- **WHEN** a signed-in user who can neither author nor open the board requests a new state
- **THEN** no state is created and the refusal is «Нет доступа»

#### Scenario: Signed out
- **WHEN** a signed-out visitor requests a new state
- **THEN** the login page opens and no state is created

### Requirement: Add failure stays in the dialog
When adding a state throws, the dialog SHALL stay open and SHALL show «Не удалось выполнить действие. Попробуйте ещё раз.» in an alert. The thrown message SHALL NOT be shown. A title refusal SHALL stay under the field and SHALL NOT be shown in that alert.

#### Scenario: Add throws
- **WHEN** confirming a new state throws
- **THEN** the dialog stays open and an alert shows «Не удалось выполнить действие. Попробуйте ещё раз.»

#### Scenario: Thrown message is hidden
- **WHEN** adding a state throws with a message that names internal data
- **THEN** that message is not shown
