# Spec Delta

## MODIFIED Requirements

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

### Requirement: Remove member keeps board content
The author SHALL be able to remove a listed member without a further warning. That removal SHALL delete only that member's access. The board, its columns, tasks, comments, and other members SHALL remain. A task on that board assigned to the removed member SHALL show `deleted_user`.

#### Scenario: Member removed
- **WHEN** the author removes a member from «Управление доступом»
- **THEN** that user no longer sees the board in their sidebar on the next load, and the board still exists for the author and remaining members

#### Scenario: Assigned tasks show deleted_user
- **WHEN** the author removes a member who is assigned to a task on that board
- **THEN** that task remains and shows `deleted_user`, and a task assigned to someone else is unchanged
