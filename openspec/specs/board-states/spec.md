# board-states Specification

## Purpose

Shows a board's states as ordered columns and lets the author add a state from the board header.

## Requirements

### Requirement: State columns
The area under the board header SHALL show one column for each state of that board, ordered by ascending integer value. Each column SHALL show that state's title at the top and SHALL have the same fixed width. A column SHALL NOT grow or shrink to fill the row. The column body SHALL show that state's tasks, as specified by board-tasks. Tags on those tasks are specified by board-tags. The column SHALL NOT show a tag strip of its own.

#### Scenario: Columns follow value
- **WHEN** a signed-in user opens an accessible board whose states have values 1 and 2
- **THEN** the column titled with value 1 is left of the column titled with value 2, each title is at the top of its column, and neither column shows a tag strip of its own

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

### Requirement: Author edit control
The board header SHALL show a pencil control immediately to the left of «+» only when the signed-in user authored that board. The control's tooltip SHALL be «Редактировать». A member who did not author the board SHALL NOT see the control. The control SHALL NOT be shown when the board's author is the sentinel deleted account.

#### Scenario: Author sees the pencil
- **WHEN** the author opens their board
- **THEN** the board header shows a pencil immediately left of «+», and its tooltip is «Редактировать»

#### Scenario: Member has no pencil
- **WHEN** a member who did not author the board opens it
- **THEN** the board header has no pencil control

### Requirement: Edit dialog lists columns
Activating the pencil SHALL open a dialog titled «Редактировать» that lists that board's columns in their current left-to-right order. Each row SHALL show a six-dot vertical grip and that column's title. The dialog SHALL offer «Сохранить» and «Отменить». Opening the dialog SHALL NOT change the stored order.

#### Scenario: Dialog opens in current order
- **WHEN** the author activates the pencil on a board whose columns are "Сделать" then "Готово"
- **THEN** the dialog title is «Редактировать», the list shows "Сделать" then "Готово", each row has a six-dot vertical grip, «Сохранить» and «Отменить» are available, and the board columns are unchanged

#### Scenario: No columns
- **WHEN** the author activates the pencil on a board with no columns
- **THEN** the dialog opens with an empty list and the board still has no columns

### Requirement: Row drag reorders the list
Dragging a row SHALL move that row within the dialog list. The drag SHALL start from the row itself, including its title and its grip. The board columns SHALL stay in the stored order while the dialog is open.

#### Scenario: Title moves a row
- **WHEN** the author drags the title "Готово" above "Сделать"
- **THEN** the dialog list shows "Готово" then "Сделать", and the board columns are still "Сделать" then "Готово"

### Requirement: Dialog clips a dragged row
While a row is dragged, any part of that row outside the dialog SHALL NOT be visible. The part that remains inside the dialog SHALL stay visible.

#### Scenario: Sideways drag is clipped
- **WHEN** the author drags a row sideways past the dialog edge
- **THEN** the part of the row outside the dialog is not visible

### Requirement: Cancel discards the order
«Отменить» and dismissing the dialog SHALL close it and SHALL leave the stored column order unchanged.

#### Scenario: Cancel after a drag
- **WHEN** the author drags a column to a new position and activates «Отменить»
- **THEN** the dialog closes and the board columns stay in their previous order

#### Scenario: Dismiss after a drag
- **WHEN** the author drags a column to a new position and dismisses the dialog
- **THEN** the dialog closes and the board columns stay in their previous order

### Requirement: Save stores the order
«Сохранить» SHALL store the dialog list as the board's column order and close the dialog. Columns SHALL then appear left to right in that order for the author and for a member. A state added afterward SHALL still appear at the right.

#### Scenario: Saved order is shown
- **WHEN** the author saves a dialog list of "Готово" then "Сделать"
- **THEN** the dialog closes and the board columns are "Готово" then "Сделать"

#### Scenario: Member sees the saved order
- **WHEN** a member opens that board after the author saved "Готово" then "Сделать"
- **THEN** that member sees "Готово" then "Сделать"

#### Scenario: Next add still appends
- **WHEN** the author adds a state titled "Проверка" after saving that order
- **THEN** "Проверка" is the rightmost column

### Requirement: Unchanged order is not written
When the dialog list matches the stored order, «Сохранить» SHALL close the dialog and SHALL NOT change the stored order.

#### Scenario: Save without dragging
- **WHEN** the author opens the dialog and activates «Сохранить» without dragging
- **THEN** the dialog closes and the board columns stay in their previous order

### Requirement: Only the author can reorder
A user who did not author the board SHALL NOT be able to reorder its columns, including a member of that board. The refusal SHALL be «Нет доступа», and the order SHALL NOT change. A signed-out visitor SHALL be sent to the login page and SHALL NOT change the order.

#### Scenario: Member request
- **WHEN** a member who did not author the board requests a new column order
- **THEN** the order is unchanged and the refusal is «Нет доступа»

#### Scenario: No access
- **WHEN** a signed-in user who can neither author nor open the board requests a new column order
- **THEN** the order is unchanged and the refusal is «Нет доступа»

#### Scenario: Signed out
- **WHEN** a signed-out visitor requests a new column order
- **THEN** the login page opens and the order is unchanged

### Requirement: Reorder failure stays in the dialog
When saving a new order throws, or the columns being saved are not the board's current columns, the dialog SHALL stay open and SHALL show «Не удалось выполнить действие. Попробуйте ещё раз.» in an alert. The thrown message SHALL NOT be shown. The stored order SHALL NOT change.

#### Scenario: Save throws
- **WHEN** confirming a new order throws
- **THEN** the dialog stays open, an alert shows «Не удалось выполнить действие. Попробуйте ещё раз.», and the board columns are unchanged

#### Scenario: Thrown message is hidden
- **WHEN** saving a new order throws with a message that names internal data
- **THEN** that message is not shown

#### Scenario: Column set changed
- **WHEN** the author saves a list that is not the board's current set of columns
- **THEN** the dialog stays open, the alert is shown, and the stored order is unchanged
