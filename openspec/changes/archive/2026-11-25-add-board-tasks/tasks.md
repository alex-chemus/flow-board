# Tasks

## 1. Schema

- [x] 1.1 Add nullable `task.assignee` in `db/schema.ts`, following design.md Decision 1. It references `user.id` with `onDelete: "set null"` and has no database default. Leave `task.author` on `on delete set default`. Run `npm run db:generate` and apply the migration with `npm run db:migrate` when Postgres is up. Verify the generated SQL adds `assignee` and says `ON DELETE SET NULL`, and that `db/schema.ts` matches Decision 1.

- [x] 1.2 Update `.cursor/rules/01-domain-model.mdc` in this same change. Document that `task.assignee` is nullable, that deleting a user sets it null, and that losing a board membership sets it to `deleted_user` (`id` 0) without deleting the task. Verify by reading those three statements in the domain model.

## 2. Reads

- [x] 2.1 Add the `readBoardWithTasks`, `readTask`, and `readAssigneeOptions` anchors and CONTRACT blocks from design.md Decision 3 in `lib/board-access.ts`. Wrap each with its anchor id and the CONTRACT fields PURPOSE, PRECONDITIONS, POSTCONDITIONS, INVARIANTS, SIDE_EFFECTS, and FORBIDDEN_CHANGES as written there. Log ENTRY, DECISION, and EXIT with ids and `reason` only. Do not log titles or descriptions. Leave the `readBoardStates` CONTRACT text unchanged. Verify by reading the three anchors against Decision 3.

- [x] 2.2 Call the existing `boardAccessCheck` anchor before any read of `task` in `readBoardWithTasks`, `readTask`, and `readAssigneeOptions`. Do not edit `boardAccessCheck` and do not weaken it. Return null without task fields when the check is false. Verify by reading that each function calls `boardAccessCheck` before its `task` select.

## 3. Task actions

- [x] 3.1 Add the `createTask`, `updateTask`, `deleteTask`, and `moveTasks` anchors and CONTRACT blocks from design.md Decision 4 in `app/actions/tasks.ts`. Wrap each with its anchor id and the CONTRACT fields as written there. Log ENTRY, DECISION, EXIT, and ERROR with ids and `reason` only. Verify by reading the four anchors against Decision 4, including the two statements in one transaction that set `priority` to `-id` and then assign `state` and `1..n`.

- [x] 3.2 Call the existing `boardAccessCheck` anchor before any read or write of `task` in `createTask`, `updateTask`, `deleteTask`, and `moveTasks`. Return «Нет доступа» and write nothing when the check is false or the caller is `DELETED_USER_ID`. Do not edit `boardAccessCheck`. Verify by reading that each action calls `boardAccessCheck` before the transaction and that a false check returns before any insert, update, or delete.

## 4. Membership

- [x] 4.1 Update the `revokeBoardShare` and `leaveBoard` anchors and CONTRACT blocks from design.md Decision 5 in `app/actions/boards.ts`. When a membership row is deleted, the same transaction sets `task.assignee` to `DELETED_USER_ID` for that user's tasks on that board. Do not delete tasks, columns, or comments. A missing membership writes no assignee change. Verify by reading both anchors: the assignee update shares the transaction with the `board_x_user` delete, and the CONTRACT text no longer says the only side effect is that delete.

## 5. Board UI

- [x] 5.1 Move the board header and columns into `app/(app)/boards/[boardId]/layout.tsx` and make `page.tsx` return null, following design.md Decision 2. The layout calls `readBoardWithTasks` and `forbidden()` when that returns null. Add `tasks/new/page.tsx`, `tasks/[taskId]/page.tsx`, and `tasks/[taskId]/edit/page.tsx`. A missing task, a task from another board, and a `state` that is not on the board call `forbidden()`. Verify by reading the layout and the three pages: the columns render in the layout, and each dialog route is a child of `[boardId]`.

- [x] 5.2 Build the column list, cards, forms, view, and drag, following design.md Decision 6. «Добавить» sits under the scrolling list and links to `tasks/new?state=`. Cards are fixed height, use `TruncatedText`, and show «Не назначен» or `deleted_user`. Create is titled «Новая задача» and selects the board author. Edit is prefilled and returns to the view on save and cancel. The view pencil tooltip is «Редактировать». The red trash tooltip is «Удалить» and only renders when `canDelete` is true. `WarningDialog` uses «Удалить задачу?» and «Задача будет удалена без возможности восстановления.». Drag uses the installed `@dnd-kit/react` `group` and clips to `[data-testid="board-columns"]`. Blank title shows «Введите название» under the field. «Нет доступа» and «Не удалось выполнить действие. Попробуйте ещё раз.» use `ActionAlert`, and a throw uses `rethrowNavigationError` without showing the thrown message. Verify by reading the components for those strings, the trash guard, and the clip target.

- [x] 5.3 Add `e2e/tasks.spec.ts` for the scenarios in `specs/board-tasks/spec.md` and the assignee scenarios in `specs/board-access/spec.md`. Sign in users created in the test, not `admin`. Cover create with the author selected and with «Не назначен», a blank title, the card order, the view and edit routes, delete by the task author, no trash for a member who is neither author nor assignee, drag within a column and into another column, a forbidden task address, and a removed member whose task shows `deleted_user`. Verify with `npm run test:e2e -- e2e/tasks.spec.ts`.

- [x] 5.4 Update `docs/architecture/project-graph.xml` in this same change. Add the task read and action components, the board task UI, and the task routes. Connect the actions to `boardAccess` and to `task`. Record two decisions: `assignee` is nullable and becomes null when the user account is deleted; `revokeBoardShare` and `leaveBoard` set that user's assignments on the board to `deleted_user` in the same transaction. Verify by reading those components, connections, and both decisions in the file.
