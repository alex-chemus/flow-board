# Spec Delta

## ADDED Requirements

### Requirement: Rename control on an owned board
Each owned board's menu SHALL offer «Переименовать» as its first item and SHALL still offer «Удалить» and «Управление доступом».

#### Scenario: Owned board menu includes rename
- **WHEN** the user opens the menu of a board they authored
- **THEN** «Переименовать» is the first item, and «Удалить» and «Управление доступом» remain available

### Requirement: Shared board has no rename
A shared board's menu SHALL NOT offer «Переименовать».

#### Scenario: Shared board menu omits rename
- **WHEN** the user opens the menu of a board shared with them
- **THEN** «Переименовать» is not available

### Requirement: Rename replaces the title
Choosing «Переименовать» SHALL replace that row's title with a text field, a cancel cross, and a confirm checkmark, with the cross to the left of the checkmark. The row's menu control SHALL stay in place. The field SHALL contain the stored title, or be empty when the board has no title.

#### Scenario: Editor opens on the stored title
- **WHEN** the author chooses «Переименовать» on a board titled "Релиз"
- **THEN** the title is replaced by a text field containing "Релиз", a cancel cross, and a confirm checkmark to the right of the cross, and the actions menu remains

#### Scenario: Untitled board opens an empty field
- **WHEN** the author chooses «Переименовать» on a board with no title
- **THEN** the field is empty

### Requirement: Confirm stores the title
The checkmark and Enter SHALL save the field's value as the board's title and close the field. A value that is not empty after trimming SHALL be stored without surrounding whitespace and shown as that text.

#### Scenario: Checkmark renames
- **WHEN** the author confirms the field with the checkmark and the value "Релиз 2"
- **THEN** the field closes and the row shows "Релиз 2"

#### Scenario: Enter renames
- **WHEN** the author presses Enter in the field with the value "Релиз 2"
- **THEN** the field closes and the row shows "Релиз 2"

#### Scenario: Surrounding spaces are removed
- **WHEN** the author confirms the value " Релиз "
- **THEN** the board is shown as "Релиз"

### Requirement: Blank rename stores no title
A value that is empty after trimming SHALL be stored as no title, and the sidebar SHALL show that board as «Без названия».

#### Scenario: Empty string
- **WHEN** the author confirms an empty field
- **THEN** the board is stored with no title and the row shows «Без названия»

#### Scenario: Whitespace only
- **WHEN** the author confirms a value made only of spaces
- **THEN** the board is stored with no title and shown as «Без названия»

### Requirement: Escape leaves the title
Pressing Escape SHALL close the field and SHALL leave the stored title unchanged.

#### Scenario: Escape cancels
- **WHEN** the author has changed the field and presses Escape
- **THEN** the row shows the previous title and the stored title is unchanged

### Requirement: Cross cancels rename
A cancel cross SHALL sit to the left of the confirm checkmark. Activating it SHALL close the field and SHALL leave the stored title unchanged.

#### Scenario: Cross cancels
- **WHEN** the author has changed the field and activates the cross
- **THEN** the row shows the previous title and the stored title is unchanged

### Requirement: One board renames at a time
At most one owned board SHALL show the rename field. Choosing «Переименовать» on another board SHALL close the open field and SHALL leave that board's stored title unchanged.

#### Scenario: Second rename closes the first
- **WHEN** the author is renaming one board and chooses «Переименовать» on another board they authored
- **THEN** the first board shows its previous title, its stored title is unchanged, and the second board shows the rename field

### Requirement: Only the author can rename
The system SHALL change a board's title only when the caller authored that board. Any other caller SHALL leave the title unchanged.

#### Scenario: Non-author request
- **WHEN** a user who is not the author requests a rename
- **THEN** the title is unchanged

### Requirement: Rename keeps the rest of the board
A successful rename SHALL change only the title. The board's position in «Мои доски», its memberships, columns, tasks, and comments SHALL remain. Each member SHALL see the new title under «Общие» the next time their sidebar loads.

#### Scenario: Position and members stay
- **WHEN** the author renames a board that has members and is not first under «Мои доски»
- **THEN** the board stays in the same position, those members still have access, and each sees the new title under «Общие» on their next sidebar load
