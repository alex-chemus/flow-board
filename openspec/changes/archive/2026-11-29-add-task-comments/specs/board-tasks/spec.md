# Spec Delta

## MODIFIED Requirements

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
