# Proposal

## Why

A signed-in user can list, share, leave, and delete boards, but cannot create one. The sidebar already shows «Создать» above the lists, and that control is specified to do nothing. The `board` and `board_x_user` tables can already store a new board and its first members.

## What Changes

- Activating «Создать» in the left sidebar opens a dialog for a new board. Closing or cancelling the dialog creates nothing.
- The dialog has a title field, then a participants block: a username field, «Добавить», and the list of people added from that field. Adding and rejecting a username follows the same rules as «Управление доступом» (trim, exact case-sensitive match, Russian errors, no author, no sentinel deleted account, no duplicate).
- A listed participant can be removed from the draft before the board exists. That removal does not touch any saved board.
- Confirming the dialog creates one board authored by the current user and one membership per listed participant. The board then appears under «Мои доски». Each added user sees it under «Общие» on their next sidebar load. A blank title is stored as no title and shown as «Без названия».
- The author is not inserted as a member and does not appear in the participant list. The board title in the sidebar still does not navigate.

## Capabilities

### New Capabilities

- `board-creation`: creating a board the current user authors, including an optional title and an initial set of members chosen in the dialog before the board exists.

### Modified Capabilities

- `board-access`: the «Создать» control no longer does nothing. Activating it opens the creation dialog. Listing, sharing an existing board, leaving, and deleting stay as they are.

## Impact

- **UI**: the sidebar «Создать» button opens a new dialog. The participant block matches the existing access dialog (username field, «Добавить», a row per person with «Удалить»). Copy stays Russian. No new shadcn component is required; dialog and button already exist.
- **Server**: one action creates the board and its initial memberships together, and reuses the username rules from sharing. An unauthenticated caller cannot create a board. No new table or column.
- **Anchors**: a new create-board anchor with a CONTRACT and structured logs. `boardAccessCheck` stays the check for an existing board; it is not weakened to cover creation.
- **Docs**: record the create action and the decision to stage members before insert in `docs/architecture/project-graph.xml` in this same change.
- **Out of scope**: default columns, tasks, tags, a board page, renaming «Создать», roles beyond author and member, username search or autocomplete, and live updates to another user's sidebar.
