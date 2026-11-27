# Spec Delta

## MODIFIED Requirements

### Requirement: Task card
A task card SHALL show the title and the assignee on separate lines. A card with no tags SHALL have one fixed height. A card with tags SHALL have one fixed height tall enough for those lines and one tag line. Text that does not fit SHALL end in an ellipsis, and a tooltip SHALL show the full text. Tags on the card are specified by board-tags.

#### Scenario: Long title
- **WHEN** a task title is longer than the card
- **THEN** the card cuts the title with an ellipsis and a tooltip shows the full title

#### Scenario: Long assignee
- **WHEN** the assignee name is longer than the card
- **THEN** the card cuts that name with an ellipsis and a tooltip shows the full name

#### Scenario: Tags change the height
- **WHEN** one task has tags and another task on the same board has none
- **THEN** the card with tags is taller by one tag line, and each card keeps a fixed height

### Requirement: Create form
«Добавить» SHALL open a dialog titled «Новая задача» for that column, with «Исполнитель», «Название», a multiline «Описание», «Теги» to the right of «Описание», «Отменить», and «Добавить». Opening it SHALL NOT create a task or a tag. The select SHALL list «Не назначен», the board author, and each member, once each, and SHALL select the board author. It SHALL NOT list the sentinel deleted account. How «Теги» behaves is specified by board-tags.

#### Scenario: Form opens empty of tasks
- **WHEN** a user activates «Добавить» under a column
- **THEN** the dialog title is «Новая задача», the board author is selected, «Теги» is shown, and no task or tag exists yet

#### Scenario: Sentinel author is not selected
- **WHEN** a member opens «Новая задача» on a board whose author is the sentinel deleted account
- **THEN** «Не назначен» is selected and `deleted_user` is not in the list
