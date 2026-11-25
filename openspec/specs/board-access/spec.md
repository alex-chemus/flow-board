# board-access Specification

## Purpose

Lets a signed-in user see the boards they authored and the boards shared with them, and change that access by inviting, removing, leaving, or deleting.

## Requirements

### Requirement: Sidebar on authenticated pages
The system SHALL show a left sidebar under the header on authenticated app pages and SHALL NOT show that sidebar on the login or register page.

#### Scenario: Signed-in app page
- **WHEN** an authenticated user opens an app page other than login or register
- **THEN** a left sidebar is shown under the header

#### Scenario: Login and register stay without the sidebar
- **WHEN** a visitor opens the login page or the register page
- **THEN** the sidebar is not shown

### Requirement: Create control opens the dialog
The sidebar SHALL show a «Создать» control above the board lists. Activating it SHALL open the creation dialog and SHALL NOT by itself create a board, change access, or navigate.

#### Scenario: Create opens the dialog
- **WHEN** an authenticated user activates «Создать»
- **THEN** the creation dialog opens, no board is created, and the page stays where it is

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

### Requirement: Own boards listed first
The sidebar SHALL list boards the current user authored under the heading «Мои доски», above shared boards, ordered by creation time descending and then by id descending.

#### Scenario: Authored boards appear in the first section
- **WHEN** an authenticated user has authored one or more boards
- **THEN** those boards appear under «Мои доски» and nowhere else in the sidebar

#### Scenario: Newest authored board is first
- **WHEN** the user authored two boards at different times
- **THEN** the later-created board is listed above the earlier one

### Requirement: Shared boards listed separately
The sidebar SHALL list, under the heading «Общие», boards the current user is a member of and did not author, in the same order as own boards.

#### Scenario: Shared board appears under Общие
- **WHEN** another user has shared a board with the current user and the current user is not its author
- **THEN** that board appears under «Общие»

#### Scenario: Authored board is not duplicated as shared
- **WHEN** the current user authored a board and also has a membership row for it
- **THEN** the board appears only under «Мои доски»

### Requirement: Missing board title
A board with no title SHALL be shown as «Без названия».

#### Scenario: Null title
- **WHEN** a visible board has no title
- **THEN** the sidebar shows «Без названия» for that board

### Requirement: Empty section label
An empty «Мои доски» or «Общие» section SHALL still be shown, with the text «Нет досок».

#### Scenario: No shared boards
- **WHEN** the current user has no shared boards
- **THEN** the «Общие» heading is shown with «Нет досок»

### Requirement: Actions on an owned board
Each owned board SHALL offer «Удалить» and «Управление доступом», and SHALL NOT offer «Покинуть доску».

#### Scenario: Owned board menu
- **WHEN** the user opens the menu of a board they authored
- **THEN** «Удалить» and «Управление доступом» are available and «Покинуть доску» is not

### Requirement: Actions on a shared board
Each shared board SHALL offer «Покинуть доску», and SHALL NOT offer «Удалить» or «Управление доступом».

#### Scenario: Shared board menu
- **WHEN** the user opens the menu of a board shared with them
- **THEN** «Покинуть доску» is available and delete and access management are not

### Requirement: Delete board after warning
«Удалить» SHALL open a warning that the board will disappear for the author and every member, including shares, columns, tasks, and comments. The board SHALL be deleted only after the user confirms. Cancel SHALL leave the board unchanged. Only the author SHALL be able to delete it.

#### Scenario: Confirm delete
- **WHEN** the author confirms the delete warning
- **THEN** the board is removed from every user's sidebar, and its shares, columns, tasks, and comments are removed with it

#### Scenario: Cancel delete
- **WHEN** the author cancels the delete warning
- **THEN** the board and its contents remain

#### Scenario: Non-author cannot delete
- **WHEN** a user who is not the author requests deletion of the board
- **THEN** the board is not deleted

### Requirement: Leave board after warning
«Покинуть доску» SHALL open a warning that the user will lose access and the board will remain for the author and other members. The user's membership SHALL be removed only after confirmation. Cancel SHALL leave the membership unchanged. The author SHALL NOT be able to leave a board this way. A task on that board assigned to the leaving user SHALL show `deleted_user`. Cancel SHALL NOT change an assignee.

#### Scenario: Confirm leave
- **WHEN** a member who is not the author confirms the leave warning
- **THEN** that user's membership is removed, the board stays in the author's list, and other members keep their access

#### Scenario: Assigned tasks show deleted_user
- **WHEN** a member who is assigned to a task on that board confirms the leave warning
- **THEN** that task remains and shows `deleted_user`, and a task assigned to someone else is unchanged

#### Scenario: Cancel leave
- **WHEN** the member cancels the leave warning
- **THEN** the membership remains and assignees are unchanged

#### Scenario: Author cannot leave
- **WHEN** the author requests to leave the board
- **THEN** the board and the author's access remain

### Requirement: Access dialog lists members
«Управление доступом» SHALL be available only to the author and SHALL list the usernames of users who have a membership on that board. The author SHALL NOT appear in that list only because they authored the board.

#### Scenario: Members are listed
- **WHEN** the author opens «Управление доступом» for a board that has members
- **THEN** each member's username is shown

#### Scenario: Author is omitted
- **WHEN** the author opens «Управление доступом» and has no separate membership row
- **THEN** the author's username is not in the member list

### Requirement: Add member by exact username
The author SHALL be able to add a member by entering a username and activating «Добавить». The match SHALL be exact after trimming surrounding whitespace and SHALL be case-sensitive. On success the system SHALL create that user's membership, and that user SHALL see the board under «Общие» the next time their sidebar loads.

#### Scenario: Existing user is added
- **WHEN** the author submits the exact username of an existing user who is not the author and not already a member
- **THEN** that user gains access and the board appears under «Общие» on their next sidebar load

#### Scenario: Surrounding whitespace is ignored
- **WHEN** the author submits a username with spaces before or after an otherwise exact match
- **THEN** the system treats it as that username

#### Scenario: Different case is not a match
- **WHEN** the author submits a username that differs only by letter case
- **THEN** no membership is created

### Requirement: Rejected member additions
The system SHALL refuse to add a member when the username is empty, matches no account, names the author, or names someone who already has access. The sentinel deleted account SHALL be reported the same way as an unknown username. A refusal SHALL NOT create a membership.

#### Scenario: Unknown username
- **WHEN** the author submits a username that matches no account
- **THEN** the dialog reports that the user was not found and no membership is created

#### Scenario: Deleted account
- **WHEN** the author submits the sentinel deleted account's username
- **THEN** the dialog reports that the user was not found and no membership is created

#### Scenario: Author username
- **WHEN** the author submits their own username
- **THEN** no membership is created and the dialog reports that this user is already the author

#### Scenario: Already a member
- **WHEN** the author submits the username of an existing member
- **THEN** no additional membership is created and the dialog reports that this user already has access

#### Scenario: Empty username
- **WHEN** the author submits a blank username
- **THEN** no membership is created

### Requirement: Remove member keeps board content
The author SHALL be able to remove a listed member without a further warning. That removal SHALL delete only that member's access. The board, its columns, tasks, comments, and other members SHALL remain. A task on that board assigned to the removed member SHALL show `deleted_user`.

#### Scenario: Member removed
- **WHEN** the author removes a member from «Управление доступом»
- **THEN** that user no longer sees the board in their sidebar on the next load, and the board still exists for the author and remaining members

#### Scenario: Assigned tasks show deleted_user
- **WHEN** the author removes a member who is assigned to a task on that board
- **THEN** that task remains and shows `deleted_user`, and a task assigned to someone else is unchanged

### Requirement: Authorization is enforced on the server
The system SHALL enforce authorship and membership on every read or change of a board, not only by hiding controls. An unauthenticated request SHALL NOT change board access. A user SHALL receive only boards they authored or belong to.

#### Scenario: Hidden control is not the only check
- **WHEN** a member requests an author-only change such as deleting the board or editing its member list
- **THEN** the board and its memberships stay unchanged

#### Scenario: Sidebar omits inaccessible boards
- **WHEN** a board exists that the current user neither authored nor belongs to
- **THEN** that board is absent from both sidebar sections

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

### Requirement: Sidebar fills the area under the header
On an authenticated app page the sidebar SHALL fill the area under the header down to the bottom of the window. The document SHALL NOT grow to fit the board lists. «Создать» SHALL stay visible above the sections. Scrolling the main column SHALL leave the sidebar in place.

#### Scenario: A long list does not grow the page
- **WHEN** an authenticated user has more boards than fit in the sidebar
- **THEN** the sidebar reaches the bottom of the window, the page itself does not scroll, and «Создать» stays visible

#### Scenario: The main column scrolls apart from the sidebar
- **WHEN** the main column is taller than the area under the header and the user scrolls it
- **THEN** the sidebar stays in place

### Requirement: Sections start expanded and collapse independently
«Мои доски» and «Общие» SHALL each be collapsible. When the sidebar is first shown, and after a reload, both SHALL be expanded. Collapsing or expanding one SHALL NOT change the other.

#### Scenario: Both sections start expanded
- **WHEN** an authenticated user opens an app page
- **THEN** both «Мои доски» and «Общие» are expanded

#### Scenario: One section collapses alone
- **WHEN** the user collapses «Общие»
- **THEN** «Общие» shows only its heading and «Мои доски» stays expanded

#### Scenario: Reload expands both sections
- **WHEN** the user has collapsed a section and reloads the page
- **THEN** both sections are expanded

### Requirement: Expanded sections share the free space
While both sections are expanded, each SHALL take an equal share of the free space under «Создать». An expanded section with no boards SHALL still take its share and show «Нет досок».

#### Scenario: Both sections are expanded
- **WHEN** both sections are expanded
- **THEN** each occupies the same height of the free space under «Создать»

#### Scenario: An empty section keeps its share
- **WHEN** «Общие» is expanded and the user has no shared boards
- **THEN** it shows «Нет досок» and occupies the same share as «Мои доски»

### Requirement: A collapsed section yields its space
A collapsed section SHALL show only its heading. The other section, while expanded, SHALL take the remaining free space under «Создать». When both sections are collapsed, the space under the headings SHALL stay empty.

#### Scenario: The open section takes the freed space
- **WHEN** the user collapses «Общие» while «Мои доски» stays expanded
- **THEN** «Мои доски» becomes taller and fills the space under «Создать» down to the bottom of the sidebar, aside from the «Общие» heading

#### Scenario: Both sections are collapsed
- **WHEN** the user collapses both sections
- **THEN** only «Создать» and the two headings are shown, and the space below the headings is empty

### Requirement: Each section scrolls its own overflow
When a section's boards do not fit in its space, that section SHALL scroll inside itself and SHALL NOT grow. Scrolling one section SHALL NOT scroll the other section or the page.

#### Scenario: Only one section overflows
- **WHEN** «Мои доски» has more boards than fit and «Общие» does not
- **THEN** «Мои доски» scrolls inside itself, «Общие» does not scroll, and the sidebar does not grow past the window

#### Scenario: Both sections overflow
- **WHEN** both sections have more boards than fit
- **THEN** each section scrolls on its own, and scrolling one leaves the other where it was

#### Scenario: The open section still overflows after the other collapses
- **WHEN** both sections overflow and the user collapses «Общие»
- **THEN** «Мои доски» grows into the freed space, still scrolls inside itself, and the sidebar still ends at the bottom of the window
