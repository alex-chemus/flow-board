# Spec Delta

## REMOVED Requirements

### Requirement: Inert board title
**Reason**: Activating a board title opens that board instead of doing nothing.
**Migration**: Activating a title opens the board page specified by `board-page`. Menu actions and the rename field do not open it.

## ADDED Requirements

### Requirement: Board title opens the board
Activating a board's title in the sidebar SHALL open that board's page and SHALL NOT change board data. This SHALL apply to a board under «Мои доски» and to a board under «Общие».

#### Scenario: Owned title opens the board
- **WHEN** an authenticated user activates a board title under «Мои доски»
- **THEN** that board's page opens and the board data is unchanged

#### Scenario: Shared title opens the board
- **WHEN** an authenticated user activates a board title under «Общие»
- **THEN** that board's page opens and the board data is unchanged

### Requirement: Rename field does not open the board
While a board title is being edited, activating that field SHALL NOT open the board page.

#### Scenario: Rename stays in the field
- **WHEN** an authenticated user is renaming a board and activates the title field
- **THEN** the board page does not open because of that activation

### Requirement: Board menu does not open the board
Activating «Переименовать», «Удалить», «Управление доступом», or «Покинуть доску» SHALL NOT open the board page.

#### Scenario: Menu action stays put
- **WHEN** an authenticated user activates one of those menu items
- **THEN** the board page does not open because of that activation

### Requirement: Deleting the open board opens home
When the author deletes the board whose page is open, the system SHALL open the home page. Deleting a board that is not open SHALL leave the current page unchanged. Cancel and a refused delete SHALL NOT open the home page.

#### Scenario: Open board is deleted
- **WHEN** the author confirms deletion of the board they are viewing
- **THEN** the home page opens, that board is gone from the sidebar, and no row is highlighted

#### Scenario: A different board is deleted
- **WHEN** the author confirms deletion of a board while another page is open
- **THEN** that page stays open and the deleted board is gone from the sidebar

#### Scenario: Cancel delete stays
- **WHEN** the author cancels the delete warning for the board they are viewing
- **THEN** that board's page stays open

### Requirement: Leaving the open board opens home
When a member leaves the board whose page is open, the system SHALL open the home page. Leaving a board that is not open SHALL leave the current page unchanged. Cancel and a refused leave SHALL NOT open the home page.

#### Scenario: Open shared board is left
- **WHEN** a member confirms leaving the board they are viewing
- **THEN** the home page opens, that board is gone from their sidebar, and no row is highlighted

#### Scenario: A different shared board is left
- **WHEN** a member confirms leaving a board while another page is open
- **THEN** that page stays open and the left board is gone from their sidebar

#### Scenario: Cancel leave stays
- **WHEN** the member cancels the leave warning for the board they are viewing
- **THEN** that board's page stays open
