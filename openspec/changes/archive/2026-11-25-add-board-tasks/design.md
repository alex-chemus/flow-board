# Design

## Context

See proposal.md for why. Behavior is in `specs/board-tasks/spec.md`, `specs/board-page/spec.md`, `specs/board-states/spec.md`, and `specs/board-access/spec.md`.

`task` already has `title`, nullable `description`, `priority` unique on `(board, state)`, `state`, and `author` (`on delete set default` to `DELETED_USER_ID`). It has no assignee. Columns render from `readBoardStates` on `app/(app)/boards/[boardId]/page.tsx` and are empty. `reorderBoardStates` rewrites a unique integer order in one statement: a CTE sets the order to `-id`, then `UPDATE ... FROM (VALUES ...)` assigns `1..n`, because Postgres checks the unique index row by row. Dialogs use `components/ui/dialog.tsx` with `showCloseButton={false}`. Drag already uses `@dnd-kit/react` and `@dnd-kit/helpers`. `revokeBoardShare` and `leaveBoard` delete one `board_x_user` row and do not touch tasks. `boardAccessCheck` and `readBoardStates` stay unchanged.

## Goals / Non-Goals

**Goals:**

- Keep the board mounted while create, view, and edit are routes.
- Rewrite task order the same way column order is rewritten, including a move between columns.
- Make loss of membership and deletion of an account produce different assignee results.

**Non-Goals:**

- Comments, tags, and any UI for them. Changing `readBoardStates` or `boardAccessCheck`. A second drag library. A delete right for the board author who is neither the task author nor the assignee. An account-deletion screen.

## Decisions

### 1. `task.assignee`

Add a nullable `assignee` integer on `task`, referencing `user.id`, `onDelete: "set null"`. No database default. Generate the migration with `drizzle-kit generate` and apply it with `drizzle-kit migrate`.

Account deletion clears the assignee through that foreign key, so the card shows «Не назначен». Loss of membership does not use the foreign key. `revokeBoardShare` and `leaveBoard` set `assignee` to `DELETED_USER_ID` themselves. `author` stays `on delete set default`. Do not point assignee at `set default`: that would make account deletion and loss of membership look the same.

Alternative considered: leave the real user id in place and only change the label. Rejected. A later share would show that person as still assigned.

Update `01-domain-model.mdc` in this change: `task.assignee` is nullable; account deletion sets it null; loss of membership sets it to `deleted_user`. Record both choices in `docs/architecture/project-graph.xml`.

### 2. Routes over a persistent board

Move the board header and the columns into `app/(app)/boards/[boardId]/layout.tsx`. `page.tsx` returns null. The layout calls `readBoardWithTasks` and `forbidden()` when it returns null, using the same id check the board page uses now.

- `tasks/new/page.tsx` reads `searchParams.state` and renders the create dialog.
- `tasks/[taskId]/page.tsx` renders the view.
- `tasks/[taskId]/edit/page.tsx` renders the edit form.

A missing or foreign task, or a `state` that is not on that board, calls `forbidden()`. A signed-out visit still hits `requireUser()` and the login page. The dialogs are portaled, so the columns stay behind them on a fresh load. Do not use intercepting routes: a hard load would replace the board.

Closing the view, canceling create, and a successful create use `router.push` to `/boards/[boardId]`. Canceling edit and a successful edit push `/boards/[boardId]/tasks/[taskId]`. A successful delete pushes the board. Dismiss is the overlay and Escape. `showCloseButton={false}`.

All three dialogs use the default `sm:max-w-md` content and a description region with the same `min-h-32`, so an empty description does not shrink the view.

### 3. Reads

New anchors in `lib/board-access.ts`. Each calls `boardAccessCheck` before any task read. Logs use ids and a `reason`, never titles or description text.

`readBoardWithTasks`

- PURPOSE: Return the columns and tasks a caller may see on one board.
- PRECONDITIONS: `userId` and `boardId` are numbers. The caller is authenticated. The board may or may not exist.
- POSTCONDITIONS: Calls `boardAccessCheck` first. Returns null when that check is false and does not return tasks. Otherwise returns `{ isAuthor, states }`. `states` is ordered by `value` ascending. Each state includes `tasks` ordered by `priority` ascending, each `{ id, title, assigneeId, assigneeUsername }`. `assigneeUsername` is null when `assignee` is null. `isAuthor` is true only when `board.author` is `userId` and `userId` is not `DELETED_USER_ID`.
- INVARIANTS: Never returns tasks when `boardAccessCheck` is false. Never grants access itself. Does not change `readBoardStates`.
- SIDE_EFFECTS: None.
- FORBIDDEN_CHANGES: Do not read tasks before the access check. Do not weaken `boardAccessCheck`.

`readTask`

- PURPOSE: Return one task on a board the caller may see.
- PRECONDITIONS: `userId`, `boardId`, and `taskId` are numbers. The caller is authenticated.
- POSTCONDITIONS: Calls `boardAccessCheck` first. Returns null when that check is false, when the task is missing, or when `task.board` is not `boardId`. Otherwise returns the title, description, state id, author id, assignee id, assignee username, and `canDelete`. `canDelete` is true only when `userId` is not `DELETED_USER_ID` and `userId` is `task.author` or `task.assignee`.
- INVARIANTS: Never returns a task from another board. Never grants access itself.
- SIDE_EFFECTS: None.
- FORBIDDEN_CHANGES: Do not read the task before the access check. Do not treat board authorship as delete permission.

`readAssigneeOptions`

- PURPOSE: Return the assignee choices for a form on a board the caller may see.
- PRECONDITIONS: `userId` and `boardId` are numbers. `currentAssigneeId` may be null. The caller is authenticated.
- POSTCONDITIONS: Calls `boardAccessCheck` first. Returns null when that check is false. Otherwise returns `{ options, defaultAssigneeId }`. `options` is the board author when that author is not `DELETED_USER_ID`, then members ordered by username, excluding the author and `DELETED_USER_ID`, each once. Includes `deleted_user` only when `currentAssigneeId` is `DELETED_USER_ID`. `defaultAssigneeId` is the board author's id, or null when that author is the sentinel.
- INVARIANTS: The sentinel is never a choice for create. Never grants access itself.
- SIDE_EFFECTS: None.
- FORBIDDEN_CHANGES: Do not list every user in the database. Do not weaken `boardAccessCheck`.

The layout uses `readBoardWithTasks` for the header controls and the columns. It does not also need `readBoardStates`.

### 4. Task actions

New anchors in `app/actions/tasks.ts`. Each calls `requireUser()`, then `boardAccessCheck`, before any task read or write. A false check returns «Нет доступа» and writes nothing. `DELETED_USER_ID` as the caller returns «Нет доступа» and writes nothing. Success calls `revalidatePath("/", "layout")`. Logs use ids and `reason` only.

`createTask`

- PURPOSE: Add one task to a column the caller may use.
- PRECONDITIONS: The caller is authenticated. `boardId`, the state id, the title, the description, and the assignee are untrusted.
- POSTCONDITIONS: Calls `boardAccessCheck` first. Returns «Нет доступа» when that check is false, when the caller is `DELETED_USER_ID`, or when the state is not on that board. Returns «Введите название» and writes nothing when the trimmed title is empty. Accepts an assignee of null, the board author when that author is not `DELETED_USER_ID`, or a current member. Rejects `DELETED_USER_ID` and anyone else with «Нет доступа» and writes nothing. Otherwise, in one transaction that locks the board row, inserts one task with `priority` equal to the max priority in that state plus 1, or 1 when the state has no tasks, `author` equal to the caller, and description null when the trimmed description is empty. The task is then last in that column.
- INVARIANTS: Membership is enough, together with authorship of the board. The write does not update other tasks. `priority` stays unique on `(board, state)`.
- SIDE_EFFECTS: One insert, or no writes. Revalidates only after commit.
- FORBIDDEN_CHANGES: Do not weaken `boardAccessCheck`. Do not set `author` to anyone but the caller. Do not accept the sentinel as a new assignee.

`updateTask`

- PURPOSE: Change the title, description, and assignee of one task the caller may edit.
- PRECONDITIONS: The caller is authenticated. The fields are untrusted. The task may belong to another board.
- POSTCONDITIONS: Calls `boardAccessCheck` first. Returns «Нет доступа» and writes nothing when that check is false, when the caller is `DELETED_USER_ID`, or when the task is not on that board. Returns «Введите название» and writes nothing when the trimmed title is empty. Accepts null, the board author when that author is not the sentinel, or a current member. Accepts `DELETED_USER_ID` only when the task's current assignee is already `DELETED_USER_ID`. Does not change `state`, `priority`, or `author`. Sets `updated_at`. On success the caller is sent back to the view by the client.
- INVARIANTS: A save cannot move the task. A save cannot newly assign the sentinel.
- SIDE_EFFECTS: One update of those fields, or no writes.
- FORBIDDEN_CHANGES: Do not change column or priority here. Do not weaken `boardAccessCheck`.

`deleteTask`

- PURPOSE: Delete one task when the caller authored it or is assigned to it.
- PRECONDITIONS: The caller is authenticated. The task may belong to another board.
- POSTCONDITIONS: Calls `boardAccessCheck` first. Returns «Нет доступа» and writes nothing when that check is false, when the caller is `DELETED_USER_ID`, when the task is not on that board, or when the caller is neither `task.author` nor `task.assignee`. Otherwise deletes that task row.
- INVARIANTS: Board authorship alone is not enough. Comments and `task_x_tag` rows disappear only through the existing `on delete cascade`. This action does not delete them by hand.
- SIDE_EFFECTS: One task delete, or no writes.
- FORBIDDEN_CHANGES: Do not let a board author delete a task they did not create and are not assigned. Do not weaken `boardAccessCheck`.

`moveTasks`

- PURPOSE: Store a new column and order for tasks the caller may move.
- PRECONDITIONS: The caller is authenticated. The submitted orders are untrusted.
- POSTCONDITIONS: Calls `boardAccessCheck` first. Returns «Нет доступа» and writes nothing when that check is false or the caller is `DELETED_USER_ID`. Returns «Не удалось выполнить действие. Попробуйте ещё раз.» and writes nothing when a submitted state is not on that board or the submitted ids are not exactly the tasks currently in those states. Otherwise, in one transaction that locks the board row, the first statement sets `priority` to `-id` for the tasks in the affected states, and the second sets `state` and `priority` to `1..n` in the submitted order.
- INVARIANTS: A direct assignment is not used. `priority_constraint` is checked at the end of each statement. The negate and the assignment are two statements because Postgres will not update the same row twice in one statement, so a negate CTE leaves the negative priorities in place. Tasks outside the affected states are not updated.
- SIDE_EFFECTS: Those two updates, or no writes. Revalidates only after commit.
- FORBIDDEN_CHANGES: Do not update `priority` outside this transaction. Do not assign the new priorities in the same statement that negates them. Do not weaken `boardAccessCheck`.

Inside the transaction, `SELECT ... FOR UPDATE` on the board, then one `UPDATE` sets `priority` to `-id`, then a second `UPDATE ... FROM (VALUES ...)` assigns `state` and `1..n`. The values carry `id`, `state`, and the new priority. Do not combine those two updates into one statement.

### 5. Loss of membership

Update the CONTRACT of `revokeBoardShare` and `leaveBoard`. Behavior they already promise stays: only the author revokes, the author cannot leave, board content is not deleted.

Add to both POSTCONDITIONS: when a membership row is actually deleted, the same transaction sets `task.assignee` to `DELETED_USER_ID` for tasks on that board whose assignee is that user. No deleted row means no assignee write. Cancel still writes nothing, because cancel never calls the action.

Add to both INVARIANTS: tasks, columns, and comments are not deleted. Other users' assignments are not changed.

Replace SIDE_EFFECTS that say only the membership row is deleted. The effect is that delete plus the assignee update, or no writes.

FORBIDDEN_CHANGES still forbid cascade-deleting the board's own content.

`docs/architecture/project-graph.xml` records this decision in the same change.

### 6. Column UI and drag

A client board renders the columns from the layout data. Each column is a fixed `w-72` section: title, a `min-h-0 flex-1 overflow-y-auto` list, then a small «Добавить» link to `tasks/new?state=<id>`. The card is `h-16`, full width of the column padding, title on one line and assignee on the next, both `TruncatedText`. An empty assignee renders «Не назначен». Username `deleted_user` renders as that text.

One `DragDropProvider` wraps the columns. `useSortable` sets `group` to the state id. Each column is also a droppable with that same id so an empty column can receive a card. On drop, the sortable's group and index are the new place; a drop on the column droppable appends to that column. A distance activation constraint lets a click remain a link to the view. On drop, `onDragEnd` calls `event.suspend()`, commits the new order with `flushSync` so the card is already in its new slot, then calls `resume()` in a `finally` so the drop animation lands there instead of returning to the origin first. Then call `moveTasks` with every column's ordered ids. Show `ActionAlert` on the board for the failure message. Reset the local order from the server list when the action returns an error.

Clip with the same animation-frame `clip-path` as `components/edit-states-control.tsx`, measured against `[data-testid="board-columns"]`.

The pencil is `PencilIcon`, `size="icon"`, `variant="outline"`, `aria-label` and tooltip «Редактировать». The trash is `Trash2Icon` with a destructive color, `aria-label` and tooltip «Удалить», rendered only when `canDelete` is true. Confirm with `WarningDialog`: title «Удалить задачу?», description «Задача будет удалена без возможности восстановления.», confirm «Удалить».

The create and edit forms follow `AddStateControl`: local state, field error under the title, `ActionAlert` for «Нет доступа» and the failure message, `rethrowNavigationError` before the failure message. The select's empty value is «Не назначен». On create, the selected value starts as the board author id, or empty when that author is the sentinel.

## Risks / Trade-offs

- [A direct priority update collides on `priority_constraint`] → The move statement negates `priority` before assigning `1..n`, in one statement, as column reorder already does.
- [The drag overlay is portaled outside the scroller] → `clip-path` on the dragged card, not `overflow: hidden` alone.
- [A task whose author is the sentinel and whose assignee is null cannot be deleted] → Accepted. There is no account-deletion screen, and this change does not give the board author a new delete right.
- [Revoke could drop the membership and leave the old assignee if the second write fails] → Both writes share one transaction.

## Migration Plan

1. Generate and apply the `assignee` migration before the app writes that column.
2. Existing tasks have a null assignee and show «Не назначен» until someone edits them.
3. Rollback is dropping `task.assignee`. Do not drop `user.id = 0`.

## Open Questions

None.
