# board-page Specification

## Purpose

Shows the empty page of a board the user can open, the prompt to pick a board, and a forbidden page when they cannot.

## Requirements

### Requirement: Home prompt
When a signed-in user is on the home page, the content area SHALL show «Выберите или создайте доску, чтобы начать работать». The app header and the sidebar SHALL remain. A board header SHALL NOT be shown.

#### Scenario: No board is open
- **WHEN** a signed-in user opens the home page
- **THEN** the content area shows «Выберите или создайте доску, чтобы начать работать», the app header and the sidebar are shown, and no board header is shown

### Requirement: Board header
When a signed-in user opens a board they authored or belong to, the content area SHALL show a header with the same design as the app header and that board's title on the left. The app header SHALL stay above it. The board header SHALL NOT repeat the theme or account controls.

#### Scenario: Accessible board
- **WHEN** a signed-in user opens a board they authored or belong to
- **THEN** a board header appears in the content area, under the app header, with that board's title on the left

#### Scenario: Untitled board
- **WHEN** a signed-in user opens an accessible board that has no title
- **THEN** the board header shows «Без названия»

### Requirement: Board body shows states
The area under the board header SHALL show that board's state columns. Tasks in those columns are specified by board-tasks. Tags on those tasks are specified by board-tags. The area SHALL NOT show a tag strip of its own. A board with no states SHALL show no columns in that area.

#### Scenario: Open board has no states
- **WHEN** a signed-in user opens a board they can access and that board has no states
- **THEN** the area under the board header shows no columns and no tags

#### Scenario: Open board has states
- **WHEN** a signed-in user opens a board they can access and that board has states
- **THEN** the area under the board header shows those state columns and shows no tag strip of its own

### Requirement: Current board row is highlighted
The sidebar row of the open board SHALL be highlighted, under «Мои доски» or «Общие». Exactly one row SHALL be highlighted. The highlight SHALL remain while that board's title is being renamed.

#### Scenario: Owned board is open
- **WHEN** a signed-in user opens a board they authored
- **THEN** that row under «Мои доски» is highlighted and no other sidebar row is highlighted

#### Scenario: Shared board is open
- **WHEN** a signed-in user opens a board shared with them
- **THEN** that row under «Общие» is highlighted and no other sidebar row is highlighted

#### Scenario: Home has no highlight
- **WHEN** a signed-in user is on the home page
- **THEN** no sidebar row is highlighted

#### Scenario: Rename keeps the highlight
- **WHEN** the user is renaming the board that is open
- **THEN** that row stays highlighted

### Requirement: Forbidden board
When a signed-in user opens a board address they cannot access, the system SHALL show «Доска недоступна» and «У вас нет доступа к этой доске.», and SHALL offer «На главную». The app header and the sidebar SHALL remain. The board header and the board title SHALL NOT be shown.

#### Scenario: No access
- **WHEN** a signed-in user opens the address of a board they neither authored nor belong to
- **THEN** they see «Доска недоступна», «У вас нет доступа к этой доске.», and «На главную», the app header and the sidebar remain, and the board title is not shown

#### Scenario: Missing board
- **WHEN** a signed-in user opens a board address that matches no board
- **THEN** they see the same forbidden page, with no board title

#### Scenario: Invalid board address
- **WHEN** a signed-in user opens a board address whose id is not a positive whole number
- **THEN** they see the same forbidden page

#### Scenario: Forbidden has no highlight
- **WHEN** the forbidden page is shown
- **THEN** no sidebar row is highlighted

### Requirement: Forbidden has no retry
The forbidden page SHALL NOT offer a control that retries the address.

#### Scenario: No retry control
- **WHEN** the forbidden page is shown
- **THEN** it has no «Повторить» control

### Requirement: Home leaves forbidden
«На главную» on the forbidden page SHALL open the home page.

#### Scenario: Home from forbidden
- **WHEN** the user activates «На главную» on the forbidden page
- **THEN** the home page opens

### Requirement: Forbidden is its own page
The forbidden page SHALL NOT be the not-found page or the render-error page. A path the app does not have SHALL NOT show the forbidden page. A signed-out visitor who opens a path the app does not have SHALL be sent to the login page and SHALL NOT see the not-found page.

#### Scenario: Inaccessible board is not a missing page
- **WHEN** a signed-in user opens a board address they cannot access
- **THEN** the not-found page and the render-error page are not shown

#### Scenario: Unknown path is not forbidden
- **WHEN** a visitor opens a path the app does not have
- **THEN** the forbidden page is not shown

#### Scenario: Signed-in unknown path is not forbidden
- **WHEN** a signed-in user opens a path the app does not have
- **THEN** the forbidden page is not shown and the not-found page is shown

#### Scenario: Signed-out unknown path is not forbidden
- **WHEN** a signed-out visitor opens a path the app does not have
- **THEN** the login page opens, and neither the forbidden page nor the not-found page is shown

### Requirement: Signed-out board visit
A visitor who is not signed in SHALL be sent to the login page and SHALL NOT see the board or the forbidden page.

#### Scenario: No session
- **WHEN** a signed-out visitor opens a board address
- **THEN** the login page opens, and neither the board nor the forbidden page is shown
