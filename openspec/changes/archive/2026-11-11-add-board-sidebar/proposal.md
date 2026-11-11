# Proposal

## Why

A signed-in user has no way to see the boards they authored or the boards shared with them, and no way to grant, revoke, leave, or delete that access. The `board` and `board_x_user` tables already model this, but nothing in the app reads or writes them.

## What Changes

- Add a left sidebar on authenticated app pages, under the existing header. Login and register stay without it.
- The sidebar lists the current user's own boards first, then boards shared with them. A board the user authored appears only in the first list.
- Put a «Создать» button at the top of the sidebar and make each board title clickable. Both handlers are empty. Creating a board and opening a board page are out of scope.
- Own boards get a menu with «Удалить» and «Управление доступом». Shared boards get «Покинуть доску».
- «Удалить» and «Покинуть доску» each open a warning dialog and act only after confirmation. Deleting a board removes it for everyone. Leaving removes only the caller's share.
- «Управление доступом» opens a dialog where the author adds a user by exact username and removes existing members. A new member sees that board in their shared list on their next load.
- All new UI copy is Russian.

## Capabilities

### New Capabilities
- `board-access`: listing the boards a user authored or was shared, and changing that access by inviting, removing, leaving, or deleting.

### Modified Capabilities
- None. `user-auth` still only covers accounts and sessions. `color-theme` is unchanged.

## Impact

- **UI**: authenticated pages move under a route group whose layout renders the sidebar. New client pieces for the menu, the access dialog, and the two warning dialogs. shadcn dropdown-menu and dialog, matching the existing `base-vega` button and select.
- **Server**: new Server Actions to list visible boards, delete a board, add a member, remove a member, and leave a board. Each board-scoped read or write checks authorship or `board_x_user` membership. Sharing writes only `board_x_user`. Deleting a board deletes the `board` row and relies on the existing foreign-key cascade.
- **Schema**: no new tables or columns. `board.title` may be null and is shown as «Без названия».
- **Anchors**: `listVisibleBoards`, `boardAccessCheck`, `deleteBoard`, `shareBoard`, `revokeBoardShare`, `leaveBoard`, each with a CONTRACT and structured logs.
- **Docs**: record the sidebar, the actions, and the author-versus-member decision in `docs/architecture/project-graph.xml` in this same change.
- **Out of scope**: creating a board, a board page, columns, tasks, roles beyond author and member, username search, and live updates to another user's sidebar.
