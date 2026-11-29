# task-comments Specification

## Purpose

Lets people who can open a board discuss a task in its view, without changing the card or the task forms.

## Requirements

### Requirement: Comment block sits in the view
The view SHALL show a comment block under the description and the tags. The block SHALL be shown when the task has no comments. The create form and the edit form SHALL NOT show a comment field or any comments.

#### Scenario: Empty task still has the field
- **WHEN** a user opens a task that has no comments
- **THEN** the view shows an empty comment field under the description and no comment rows

#### Scenario: Create form has none
- **WHEN** a user opens «Новая задача»
- **THEN** that dialog has no comment field and no comments

#### Scenario: Edit form has none
- **WHEN** a user opens the edit form
- **THEN** that dialog has no comment field and no comments

### Requirement: Composer
The top of the comment block SHALL be a multiline field and one icon button. While adding, that button SHALL be «+» with the tooltip «Добавить».

#### Scenario: Add control
- **WHEN** a user opens a task
- **THEN** the comment field is above any comments and the button tooltip is «Добавить»

### Requirement: Comment row
Each comment SHALL show a person icon and the author's username at the top left, and the comment text below them. The text SHALL keep line breaks. The view SHALL NOT show a time or an edited mark.

#### Scenario: Row layout
- **WHEN** a task has a comment
- **THEN** the person icon and the username are above the text, on the left

#### Scenario: Line breaks
- **WHEN** a comment contains a line break
- **THEN** the view shows that break

#### Scenario: No time
- **WHEN** a user views a comment
- **THEN** the row shows no time and no edited mark

### Requirement: Newest comment is first
Comments SHALL be listed under the field, newest first. A newly added comment SHALL appear directly under the field.

#### Scenario: Later comment is higher
- **WHEN** a task has an older comment and a newer comment
- **THEN** the newer comment is directly under the field and the older comment is below it

### Requirement: Who may add
The board author and every member SHALL be able to add a comment. A user who cannot open the board SHALL NOT. A signed-out visitor SHALL be sent to the login page.

#### Scenario: Member adds
- **WHEN** a member submits a comment
- **THEN** that comment appears under the field with the member's username

#### Scenario: Author adds
- **WHEN** the board author submits a comment
- **THEN** that comment appears with the author's username

#### Scenario: Signed out
- **WHEN** a signed-out visitor submits a comment
- **THEN** the login page opens and no comment is stored

#### Scenario: Stranger
- **WHEN** a signed-in user who cannot open the board requests a comment
- **THEN** nothing is written and the refusal is «Нет доступа»

### Requirement: Author controls
The comment author SHALL see a pencil with the tooltip «Редактировать» and a red trash control with the tooltip «Удалить» at the top right of that comment. Anyone else, including the board author, SHALL NOT see those controls on that comment.

#### Scenario: Author sees both
- **WHEN** the comment author opens the view
- **THEN** that comment shows the pencil and the trash control

#### Scenario: Board author does not moderate
- **WHEN** the board author opens a comment they did not write
- **THEN** that comment has no pencil and no trash control

### Requirement: Edit uses the same field
Activating the pencil SHALL put that comment's text in the comment field and SHALL replace «+» with a save icon whose tooltip is «Сохранить». The listed comment SHALL keep showing the stored text until the save succeeds. Saving SHALL store the trimmed text, clear the field, and restore «Добавить».

#### Scenario: Pencil fills the field
- **WHEN** the author activates the pencil
- **THEN** the field shows that comment's text and the button tooltip is «Сохранить»

#### Scenario: Save updates the comment
- **WHEN** the author changes the text and activates save
- **THEN** the comment shows the new text, the field is empty, and the button tooltip is «Добавить»

#### Scenario: List stays until save
- **WHEN** the author has changed the text in the field and has not saved
- **THEN** the listed comment still shows the stored text

### Requirement: Leave edit without saving
Escape, or activating the pencil of the comment being edited, SHALL clear the field and restore «Добавить» without writing. Activating the pencil of another comment the user wrote SHALL fill the field with that other comment.

#### Scenario: Escape discards the draft
- **WHEN** the author changes the text and presses Escape
- **THEN** the stored comment is unchanged, the field is empty, and the button tooltip is «Добавить»

#### Scenario: Same pencil discards the draft
- **WHEN** the author activates the pencil of the comment being edited
- **THEN** the stored comment is unchanged and the field is empty

#### Scenario: Other pencil switches
- **WHEN** the author is editing one comment and activates the pencil of another comment they wrote
- **THEN** the field shows the other comment and the first comment is unchanged

### Requirement: Blank comment
A comment that is empty after trimming SHALL be refused. The view SHALL stay open, «Введите комментарий» SHALL be shown under the field, and nothing SHALL be written. The same refusal SHALL apply while editing.

#### Scenario: Blank add
- **WHEN** a user submits a comment that is empty after trimming
- **THEN** the view stays open, shows «Введите комментарий» under the field, and no comment is added

#### Scenario: Blank edit
- **WHEN** the author clears the field and activates save
- **THEN** the stored comment is unchanged and «Введите комментарий» is shown under the field

### Requirement: Surrounding space is removed
The stored text SHALL drop whitespace at the ends and SHALL keep whitespace inside the text.

#### Scenario: Spaces around the words
- **WHEN** a user submits a comment with spaces around the words
- **THEN** the stored comment has those surrounding spaces removed and the words remain

### Requirement: Delete asks first
Trash SHALL warn «Удалить комментарий?» and «Комментарий будет удалён без возможности восстановления.» and SHALL offer «Отмена» and «Удалить». Confirming SHALL delete that comment and leave the view open. Canceling SHALL leave the comment. While the warning is open, dismissing the view SHALL leave the view open.

#### Scenario: Confirm deletes
- **WHEN** the author confirms the warning
- **THEN** that comment is gone and the view stays open

#### Scenario: Cancel keeps it
- **WHEN** the author cancels the warning
- **THEN** the comment remains

#### Scenario: Warning holds the view
- **WHEN** the warning is open and the user dismisses the view
- **THEN** the view stays open and the comment remains

### Requirement: Non-author cannot change a comment
A user who did not write the comment SHALL NOT be able to edit or delete it, even when that user is the board author.

#### Scenario: Hidden controls are not the only check
- **WHEN** a member who did not write the comment requests an edit or a delete
- **THEN** the comment is unchanged and the refusal is «Нет доступа»

### Requirement: Sentinel author
A comment whose author is the sentinel deleted account SHALL show `deleted_user` and SHALL have no pencil and no trash control.

#### Scenario: Deleted author
- **WHEN** a user views a comment authored by the sentinel deleted account
- **THEN** the row shows `deleted_user` and has no pencil and no trash control

### Requirement: Leaving the board keeps the comment
Removing a member, or that member leaving, SHALL NOT delete their comments. Other users SHALL NOT gain edit or delete on those comments.

#### Scenario: Comment survives leaving
- **WHEN** a member who wrote a comment leaves the board
- **THEN** the comment remains on the task

#### Scenario: Others still cannot edit
- **WHEN** the board author opens that comment after the member has left
- **THEN** the comment has no pencil and no trash control

### Requirement: One scroll for the view
When the view's content is taller than the dialog, the title row, the assignee, the description, the tags, and the comments SHALL scroll together. The comment list SHALL NOT scroll on its own.

#### Scenario: Tall view scrolls once
- **WHEN** a task has more comments than fit in the dialog
- **THEN** the title and the comments move in the same scroll, and the comment list has no scroll of its own

### Requirement: Card ignores comments
A task card SHALL NOT change because the task has comments. It SHALL NOT show a count, an icon, or an extra line for them.

#### Scenario: Card stays
- **WHEN** a task has comments
- **THEN** its card matches a task with the same title, assignee, and tags and no comments

### Requirement: Refresh keeps comments
Refreshing the view address SHALL show the stored comments.

#### Scenario: Refresh
- **WHEN** a user refreshes the view of a task that has a comment
- **THEN** the comment is still shown

### Requirement: Comment failure stays in the view
When adding, editing, or deleting a comment throws, the view SHALL stay open and SHALL show «Не удалось выполнить действие. Попробуйте ещё раз.» A thrown message SHALL NOT be shown. A blank comment SHALL stay under the field and SHALL NOT be shown in that alert. «Нет доступа» SHALL be shown in an alert, and the view SHALL stay open.

#### Scenario: Add throws
- **WHEN** adding a comment throws
- **THEN** the view stays open and shows that alert

#### Scenario: Blank is not the alert
- **WHEN** a user submits an empty comment
- **THEN** «Введите комментарий» is under the field and that alert is not shown

### Requirement: Deleting the task deletes its comments
Deleting a task SHALL delete that task's comments.

#### Scenario: Task delete removes comments
- **WHEN** a user deletes a task that has comments
- **THEN** those comments are gone with the task
