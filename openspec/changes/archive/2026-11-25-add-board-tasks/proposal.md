# Proposal

## Why

A board already shows columns, but a column cannot hold work. People who share a board need to add a task, see who it is assigned to, open it, edit it, move it, and delete it.

## What Changes

- Each column lists that board's tasks for that state. A smaller `priority` is higher in the column. A task card has a fixed size and shows the title and the assignee. Text that does not fit is cut with an ellipsis, and a tooltip shows the full text.
- Under the list, every user who can open the board sees a small «Добавить» control. It opens a create form for that column. The form has an assignee select, a title, and a multiline description. The select lists the board author and the users who have a membership. The author is selected by default. The assignee may be left empty, which is shown as «Не назначен». Create and edit are available to the author and to every member.
- Opening, creating, and editing a task are routes under the board. The board stays on screen, and the form or the view is a dialog of one shared size. A card opens the view. The view shows the title, the assignee, and the description. A pencil with the tooltip «Редактировать» opens the edit form, already filled from that task. Closing the view returns to the board. Canceling an edit returns to the view. A successful create returns to the board. A successful edit returns to the view.
- To the right of the pencil, the task author and the assignee see a red trash control with the tooltip «Удалить». Confirming the warning deletes the task. Anyone else does not see the control and cannot delete the task.
- Drag and drop is on for every user who can open the board. It changes a task's column and its order. A card dragged past the board container is clipped to that container.
- Removing a member, or that member leaving, keeps the board and its tasks. Tasks on that board assigned to that user then show `deleted_user`. Deleting a user account clears the assignee instead, and the card shows «Не назначен».
- Comments and tags stay out of this change. The column body still shows no tags.

## Capabilities

### New Capabilities

- `board-tasks`: Tasks in a column, the create and edit forms, the view dialog, drag-and-drop order, and who may delete a task.

### Modified Capabilities

- `board-page`: The area under the board header shows tasks inside the columns. It still shows no tags.
- `board-states`: A column body shows that state's tasks. It still shows no tags. Column order, width, and the author's column controls stay as they are.
- `board-access`: Removing a member, and a member leaving, keeps the board and its tasks, and tasks that user was assigned show `deleted_user`.

## Impact

- **Schema**: `task.assignee`, a nullable reference to `user` with `on delete set null`. One migration. `task.description` already exists and is unchanged.
- **Routes**: the board canvas moves to the `[boardId]` layout. Child routes open create (`tasks/new?state=`), view (`tasks/[taskId]`), and edit (`tasks/[taskId]/edit`) as dialogs over the columns.
- **Server**: new task reads and actions, each behind `boardAccessCheck`. Moving tasks rewrites `priority` in one transaction. `revokeBoardShare` and `leaveBoard` also set that user's assignments on the board to the `deleted_user` row. They still do not delete tasks.
- **Anchors**: new task anchors, and updated CONTRACT text on `revokeBoardShare` and `leaveBoard`. `boardAccessCheck` and `readBoardStates` stay as they are.
- **Docs**: `01-domain-model.mdc` and `docs/architecture/project-graph.xml` in the same change.
- **Tests**: e2e for create, view, edit, delete, drag, a forbidden task, and an assignee who becomes `deleted_user`.
