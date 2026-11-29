# board-tasks Specification

## Purpose

Lets people who can open a board add, view, edit, move, and delete tasks in that board's columns.

## Requirements

### Requirement: Tasks sit in their column
Each column SHALL list the tasks in that state, ordered by ascending priority. A task SHALL appear in only one column of that board.

#### Scenario: Lower priority is higher
- **WHEN** a column has one task with priority 1 and another with priority 2
- **THEN** the priority 1 task is above the priority 2 task

#### Scenario: Empty column
- **WHEN** a column has no tasks
- **THEN** that column shows no task cards

### Requirement: Task card
A task card SHALL show the title and the assignee on separate lines. A card with no tags SHALL have one fixed height. A card with tags SHALL have one fixed height tall enough for those lines and one tag line. Text that does not fit SHALL end in an ellipsis, and a tooltip SHALL show the full text. Tags on the card are specified by board-tags. Comments SHALL NOT change the card. How comments behave is specified by task-comments.

#### Scenario: Long title
- **WHEN** a task title is longer than the card
- **THEN** the card cuts the title with an ellipsis and a tooltip shows the full title

#### Scenario: Long assignee
- **WHEN** the assignee name is longer than the card
- **THEN** the card cuts that name with an ellipsis and a tooltip shows the full name

#### Scenario: Tags change the height
- **WHEN** one task has tags and another task on the same board has none
- **THEN** the card with tags is taller by one tag line, and each card keeps a fixed height

#### Scenario: Comments leave the card
- **WHEN** a task has comments
- **THEN** the card matches a task with the same title, assignee, and tags and no comments

### Requirement: Unassigned task
A task with no assignee SHALL show «Не назначен» on the card and in the view.

#### Scenario: No assignee
- **WHEN** a user views a task that has no assignee
- **THEN** the card and the view show «Не назначен»

### Requirement: Sentinel assignee
A task assigned to the sentinel deleted account SHALL show `deleted_user` on the card and in the view.

#### Scenario: Sentinel assignee
- **WHEN** a user views a task assigned to the sentinel deleted account
- **THEN** the card and the view show `deleted_user`

### Requirement: Add control
Under each column's task list, every user who can open the board SHALL see a small «Добавить» control. The list SHALL scroll above that control, and the control SHALL stay at the bottom of the column.

#### Scenario: Author and member
- **WHEN** the author and a member each open a board that has a column
- **THEN** each sees «Добавить» under that column's task list

#### Scenario: Long list
- **WHEN** a column has more tasks than fit in the column
- **THEN** the task list scrolls and «Добавить» stays at the bottom of the column

### Requirement: Create form
«Добавить» SHALL open a dialog titled «Новая задача» for that column, with «Исполнитель», «Название», a multiline «Описание», «Теги» to the right of «Описание», «Отменить», and «Добавить». Opening it SHALL NOT create a task or a tag. The select SHALL list «Не назначен», the board author, and each member, once each, and SHALL select the board author. It SHALL NOT list the sentinel deleted account. How «Теги» behaves is specified by board-tags. The form SHALL NOT show a comment field or any comments.

#### Scenario: Form opens empty of tasks
- **WHEN** a user activates «Добавить» under a column
- **THEN** the dialog title is «Новая задача», the board author is selected, «Теги» is shown, and no task or tag exists yet

#### Scenario: Sentinel author is not selected
- **WHEN** a member opens «Новая задача» on a board whose author is the sentinel deleted account
- **THEN** «Не назначен» is selected and `deleted_user` is not in the list

#### Scenario: Form has no comments
- **WHEN** a user opens «Новая задача»
- **THEN** that dialog has no comment field and no comments

### Requirement: Create stores a task
«Добавить» SHALL store the trimmed title, the description, and the chosen assignee in that column, then show the board. An empty description SHALL be stored as no description. The new task SHALL appear at the bottom of the column. The user who created it SHALL be its author.

#### Scenario: Task lands at the bottom
- **WHEN** a member submits a title while the board author stays selected
- **THEN** the task appears at the bottom of that column, the card shows the author's username, and the board is shown

#### Scenario: Empty assignee
- **WHEN** a user chooses «Не назначен» and submits a title
- **THEN** the new card shows «Не назначен»

### Requirement: Blank task title
A title that is empty after trimming SHALL be refused. The dialog SHALL stay open, «Введите название» SHALL be shown under the field, and no task SHALL be created.

#### Scenario: Blank title
- **WHEN** a user submits a title that is empty after trimming
- **THEN** the dialog stays open, shows «Введите название» under the field, and the column is unchanged

### Requirement: Shared create and edit
The board author and every member SHALL be able to create and edit a task. A user who cannot open the board SHALL NOT. A signed-out visitor SHALL be sent to the login page.

#### Scenario: Member edits someone else's task
- **WHEN** a member saves the edit form of a task they did not create
- **THEN** that task shows the saved values

#### Scenario: Signed out
- **WHEN** a signed-out visitor opens a task address
- **THEN** the login page opens and no task is changed

### Requirement: Task routes keep the board
Create, view, and edit SHALL be addresses under the board. The columns SHALL stay visible behind one shared dialog size, including after a refresh. A task or column that is not on that board, or a board the user cannot open, SHALL show the same forbidden page as an inaccessible board.

#### Scenario: Card opens the view
- **WHEN** a user activates a task card
- **THEN** the view address is open, the columns stay visible, and the dialog shows that task

#### Scenario: Refresh keeps the dialog
- **WHEN** a user refreshes the view address
- **THEN** the columns and the view dialog are both shown

#### Scenario: Task from another board
- **WHEN** a signed-in user opens a task address for a task that is not on that board
- **THEN** the forbidden page is shown

### Requirement: View dialog
The view SHALL show the title, then the assignee, then the description, then the comment block specified by task-comments. A pencil at the top right SHALL have the tooltip «Редактировать» and SHALL open the edit form. Dismissing the view SHALL return to the board and SHALL NOT change the task. When the content is taller than the dialog, the title row, the assignee, the description, the tags, and the comments SHALL scroll together.

#### Scenario: View shows the fields
- **WHEN** a user opens a task that has a title, an assignee, and a description
- **THEN** the dialog shows them in that order, and the pencil tooltip is «Редактировать»

#### Scenario: Dismiss returns to the board
- **WHEN** a user dismisses the view
- **THEN** the board is shown and the task is unchanged

#### Scenario: View continues into comments
- **WHEN** a user opens a task
- **THEN** the comment block is under the description

### Requirement: Edit form
The edit form SHALL show the same fields as create, filled from that task, with «Отменить» and «Сохранить». «Отменить» and dismissing the form SHALL return to the view without changing the task. «Сохранить» SHALL store the trimmed title, the description, and the assignee, then show the view. It SHALL NOT change the column or the order. The form SHALL NOT show a comment field or any comments.

#### Scenario: Fields are filled
- **WHEN** a user activates the pencil
- **THEN** «Название», «Описание», and «Исполнитель» show that task's current values

#### Scenario: Cancel keeps the task
- **WHEN** a user changes the title and activates «Отменить»
- **THEN** the view shows the previous title

#### Scenario: Save returns to the view
- **WHEN** a user changes the title and activates «Сохранить»
- **THEN** the view shows the new title and the task stays in the same column

#### Scenario: Form has no comments
- **WHEN** a user opens the edit form
- **THEN** that dialog has no comment field and no comments

### Requirement: Sentinel value on edit
When the assignee is the sentinel deleted account, the edit select SHALL show `deleted_user` as the current value. That account SHALL NOT be offered for a task that is not already assigned to it. Saving without a change SHALL leave that assignee. The user SHALL be able to choose the board author, a current member, or «Не назначен» instead.

#### Scenario: Save keeps deleted_user
- **WHEN** a user saves the edit form of a task assigned to the sentinel without changing the assignee
- **THEN** the task still shows `deleted_user`

#### Scenario: Assignee can be cleared
- **WHEN** a user changes that assignee to «Не назначен» and saves
- **THEN** the task shows «Не назначен»

### Requirement: Delete task
The view SHALL show a red trash control to the right of the pencil, with the tooltip «Удалить», only when the signed-in user is the task author or the assignee. It SHALL warn «Удалить задачу?» and «Задача будет удалена без возможности восстановления.» and SHALL offer «Удалить». Confirming SHALL delete the task and show the board. Canceling SHALL leave the task. Anyone else SHALL NOT see the control and SHALL NOT be able to delete the task.

#### Scenario: Author deletes
- **WHEN** the task author confirms the warning
- **THEN** the task is gone and the board is shown

#### Scenario: Assignee deletes
- **WHEN** the assignee, who did not create the task, confirms the warning
- **THEN** the task is gone

#### Scenario: Other member cannot delete
- **WHEN** a member who is neither the task author nor the assignee opens the view
- **THEN** the view has no trash control and a delete request leaves the task

#### Scenario: Cancel delete
- **WHEN** the task author cancels the warning
- **THEN** the task remains

#### Scenario: Board author is not enough
- **WHEN** the board author opens a task they did not create and are not assigned
- **THEN** the view has no trash control

### Requirement: Drag moves a task
Drag and drop SHALL be available to the board author and every member. Dropping a card SHALL store its column and its place in that column. A smaller priority SHALL remain higher. A click that is not a drag SHALL open the view.

#### Scenario: Reorder in a column
- **WHEN** a user drags the lower task above the upper task in one column
- **THEN** that task stays in the column and is shown above the other

#### Scenario: Move to another column
- **WHEN** a user drags a task into another column
- **THEN** the task leaves the first column and appears in the second at the dropped position

#### Scenario: Member can drag
- **WHEN** a member drops a task in a new place
- **THEN** that column and order stay after a reload

### Requirement: Drag is clipped
While a card is dragged, any part of that card outside the board's column area SHALL NOT be visible.

#### Scenario: Drag past the edge
- **WHEN** a user drags a card past the edge of the column area
- **THEN** the part outside that area is not visible

### Requirement: Drag failure
When a drop cannot be stored, the board SHALL show «Не удалось выполнить действие. Попробуйте ещё раз.» and the stored column and order SHALL NOT change. A thrown message SHALL NOT be shown.

#### Scenario: Stale drop
- **WHEN** the tasks being saved are no longer the tasks in those columns
- **THEN** that alert is shown and the previous order remains

### Requirement: Form failure stays open
When create or edit throws, the dialog SHALL stay open and SHALL show «Не удалось выполнить действие. Попробуйте ещё раз.» A thrown message SHALL NOT be shown. A blank title SHALL stay under the field and SHALL NOT be shown in that alert.

#### Scenario: Create throws
- **WHEN** creating a task throws
- **THEN** the create dialog stays open and shows that alert

### Requirement: Server refuses a stranger
A user who cannot open the board SHALL receive «Нет доступа» on create, edit, delete, and drag, and the tasks SHALL NOT change.

#### Scenario: Hidden control is not the only check
- **WHEN** a signed-in user who cannot open the board requests a task change
- **THEN** nothing is written and the refusal is «Нет доступа»
