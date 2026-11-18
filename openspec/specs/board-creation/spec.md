# board-creation Specification

## Purpose

Lets a signed-in user create a board they author, with an optional title and an initial set of members chosen in the dialog before the board exists.

## Requirements

### Requirement: Creation dialog contents
The creation dialog SHALL be in Russian and SHALL show a title field, then a participants block with a username field labeled «Имя пользователя», an «Добавить» control, and the list of participants added from that field. The dialog title SHALL be «Создать доску». Each listed participant SHALL have «Удалить». The dialog SHALL offer «Создать» and a way to cancel.

#### Scenario: Empty dialog
- **WHEN** the user opens the creation dialog
- **THEN** the title is «Создать доску», the title field and the participant list are empty, and «Имя пользователя», «Добавить», «Создать», and cancel are available

### Requirement: Blank title is stored as none
A title that is empty after trimming SHALL be stored as no title, and the sidebar SHALL show that board as «Без названия».

#### Scenario: Empty title
- **WHEN** the user confirms creation with an empty title
- **THEN** the board is stored with no title and appears under «Мои доски» as «Без названия»

#### Scenario: Whitespace title
- **WHEN** the user confirms creation with a title made only of spaces
- **THEN** the board is stored with no title and shown as «Без названия»

### Requirement: Given title is kept
A title that is not empty after trimming SHALL be stored without surrounding whitespace and shown as that text under «Мои доски».

#### Scenario: Named board
- **WHEN** the user confirms creation with the title " Релиз "
- **THEN** the new board appears under «Мои доски» with the title "Релиз"

### Requirement: Stage participant by exact username
«Добавить» SHALL stage a user by the same username rules as sharing an existing board: trim surrounding whitespace, exact case-sensitive match, and an existing account that is not the author and not the sentinel deleted account. On success the username SHALL appear in the list and the field SHALL clear. Staging SHALL NOT create a board or a membership.

#### Scenario: Existing user is staged
- **WHEN** the user enters the exact username of another account and activates «Добавить»
- **THEN** that username appears in the participant list, the field clears, and no board exists yet

#### Scenario: Surrounding whitespace is ignored
- **WHEN** the user submits a username with spaces before or after an otherwise exact match
- **THEN** the system stages that user

#### Scenario: Different case is not a match
- **WHEN** the user submits a username that differs only by letter case
- **THEN** that user is not staged and no board is created

#### Scenario: Enter in the username field does not create
- **WHEN** the user presses Enter in the username field with an exact username of another account
- **THEN** that user is staged and no board is created

### Requirement: Participant list keeps add order
The participant list SHALL show staged users in the order they were added.

#### Scenario: Later participant is last
- **WHEN** the user stages one username and then a second username
- **THEN** the first username is shown above the second

### Requirement: Rejected participant additions
The system SHALL refuse to stage a participant when the username is empty, matches no account, names the author, names the sentinel deleted account, or names someone already staged. A refusal SHALL leave the list unchanged and SHALL NOT create a board or a membership. Unknown and deleted accounts SHALL be reported as not found. The author's username SHALL be reported as already the author. A duplicate SHALL be reported as already having access.

#### Scenario: Unknown username
- **WHEN** the user submits a username that matches no account
- **THEN** the dialog reports that the user was not found, the list is unchanged, and no board is created

#### Scenario: Deleted account
- **WHEN** the user submits the sentinel deleted account's username
- **THEN** the dialog reports that the user was not found and no board is created

#### Scenario: Author username
- **WHEN** the user submits their own username
- **THEN** the user is not staged and the dialog reports that this user is already the author

#### Scenario: Already staged
- **WHEN** the user submits the username of someone already in the participant list
- **THEN** the list is unchanged and the dialog reports that this user already has access

#### Scenario: Empty username
- **WHEN** the user submits a blank username
- **THEN** the list is unchanged and no board is created

### Requirement: Remove a staged participant
The user SHALL be able to remove a listed participant before confirming. That removal SHALL drop only the draft entry.

#### Scenario: Removed participant is not a member
- **WHEN** the user stages a participant, removes them, and then confirms
- **THEN** the board is created without a membership for that user

### Requirement: Confirm creates the board and its memberships together
Activating «Создать» SHALL create one board authored by the current user and one membership for each currently staged participant. The author SHALL NOT receive a membership. If any staged username fails the add rules at confirm time, the system SHALL create neither the board nor any membership and SHALL keep the dialog open. Enter in the title field SHALL NOT create the board.

#### Scenario: Board with participants
- **WHEN** the user activates «Создать» with two staged participants who are still eligible
- **THEN** one board exists, the current user is its author, both participants have a membership, the author has no membership, and the dialog closes

#### Scenario: Board with no participants
- **WHEN** the user activates «Создать» with no staged participants
- **THEN** one board exists, authored by the current user, with no membership rows, and the dialog closes

#### Scenario: Stale participant aborts creation
- **WHEN** a staged username is no longer eligible when the user activates «Создать»
- **THEN** no board and no membership are created, and the dialog stays open

#### Scenario: Enter in the title field
- **WHEN** the user presses Enter in the title field
- **THEN** no board is created and the dialog stays open

### Requirement: Cancel discards the draft
Cancelling or dismissing the dialog SHALL discard the title and the staged participants and SHALL NOT create a board or a membership.

#### Scenario: Cancel
- **WHEN** the user has entered a title and staged a participant and then cancels
- **THEN** no board and no membership exist

#### Scenario: Reopen is empty
- **WHEN** the user opens the creation dialog after cancelling a draft
- **THEN** the title field and the participant list are empty

### Requirement: New board is visible to the author and the members
After a successful create, the board SHALL appear under «Мои доски» for the author, ordered with that user's other authored boards by creation time descending and then by id descending. Each added user SHALL see the board under «Общие» the next time their sidebar loads.

#### Scenario: Newest authored board is first
- **WHEN** the user creates a board and already has an older authored board
- **THEN** the new board is listed above the older one under «Мои доски»

#### Scenario: Member sees a shared board
- **WHEN** a staged participant's sidebar loads after the board was created
- **THEN** that board appears under «Общие» and not under «Мои доски»

### Requirement: Creation adds no board content
Creating a board SHALL NOT create columns, tasks, tags, or comments. A successful create SHALL open that new board's page.

#### Scenario: Empty board, same page
- **WHEN** the user creates a board
- **THEN** that board has no columns, tasks, tags, or comments, its page opens, and its row under «Мои доски» is highlighted

### Requirement: Unauthenticated create is refused
A request without an authenticated user SHALL NOT create a board or a membership.

#### Scenario: Signed out
- **WHEN** a create request arrives without an authenticated user
- **THEN** no board is created
