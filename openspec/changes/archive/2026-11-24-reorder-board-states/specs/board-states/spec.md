# Spec Delta

## ADDED Requirements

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
