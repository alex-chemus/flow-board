# Design

## Context

See proposal.md for why. Behavior is in `specs/task-comments/spec.md` and `specs/board-tasks/spec.md`.

`comment` already exists: `text`, `created_at`, `updated_at`, `author` (set default to `deleted_user`), `task` (cascade on task delete). Nothing reads or writes it. `readTask` is used by both the view page and the edit page and does not return comments. `readBoardWithTasks` builds the cards and does not read comments. `deleteTask` does not mention comments; the foreign key already removes them. `revokeBoardShare` and `leaveBoard` do not delete comments.

The view is `components/task-view-dialog.tsx`. Its `DialogContent` is `sm:max-w-3xl` and has no max height. Task delete already opens `WarningDialog` and ignores a view dismiss while that warning is open. The form is a different dialog and a different route.

## Goals / Non-Goals

**Goals:**

- One read and three writes, each after `boardAccessCheck`, with edit and delete also requiring the comment author.
- Keep the comment draft in the view. The server stores a comment only on add, save, or confirmed delete.

**Non-Goals:**

- A comment count or any other card change. Comments on the create or edit form. Timestamps or an edited mark. Moderation by the board author. A schema change. Editing `boardAccessCheck`, `readTask`, `readBoardWithTasks`, `deleteTask`, `revokeBoardShare`, or `leaveBoard`.

## Decisions

### 1. Read comments only for the view

Add `readTaskComments` in `lib/board-access.ts`. The view page calls it beside `readTask`. The edit page does not. Order is `created_at` descending, then `id` descending, so a new row is first under the field. Do not add comments to `readBoardWithTasks`.

`updated_at` stays null on insert and is set to now on a successful edit. The view does not render either timestamp.

Record in `docs/architecture/project-graph.xml` in this same change: the `comment` table, the read, the three actions, and the view block. Decision: comments are shown and written only from the view; only the comment author may edit or delete; the list is newest first. `boardAccessCheck` stays the access decision, and authorship of the board is not edit permission.

Alternative considered: return comments from `readTask`. Rejected. The edit page would load a block it must not show.

### 2. Three actions, author check on the write

Add `app/actions/comments.ts` with `createTaskComment`, `updateTaskComment`, and `deleteTaskComment`. Follow `app/actions/tasks.ts`: `requireUser`, then `boardAccessCheck`, then prove the task belongs to the board. Update and delete also prove the comment belongs to that task and `comment.author` is the caller. `DELETED_USER_ID` is never an author for these writes.

Trim the text. Empty after trim returns «Введите комментарий» from `lib/constants/messages.ts` and writes nothing. Any other refusal returns «Нет доступа» and writes nothing. Success calls `revalidatePath("/", "layout")` and leaves the user on the view.

Logs use ids and `reason` only: `userId`, `boardId`, `taskId`, `commentId`. Do not log the text.

Do not delete comments in `revokeBoardShare` or `leaveBoard`. Do not add a manual comment delete in `deleteTask`.

Alternative considered: let the board author delete any comment. Rejected. The spec allows only the comment author.

### 3. Anchors

Do not edit `boardAccessCheck`. Add these CONTRACT blocks.

`readTaskComments` — anchor `readTaskComments`.

- PURPOSE: Return the comments on one task the caller may see.
- PRECONDITIONS: `userId`, `boardId`, and `taskId` are numbers. The caller is authenticated. The task may or may not exist.
- POSTCONDITIONS: Calls `boardAccessCheck` first. Returns null when that check is false, when the task is missing, or when `task.board` is not `boardId`, and does not return comments. Otherwise returns that task's comments ordered by `created_at` descending, then `id` descending. Each item is `{ id, text, authorId, authorUsername, canModify }`. `canModify` is true only when `userId` is not `DELETED_USER_ID` and `userId` is `comment.author`. `authorUsername` is that author's username, including `deleted_user`.
- INVARIANTS: Never grants access itself. Never returns a comment from another task. Board authorship does not set `canModify`.
- SIDE_EFFECTS: None.
- FORBIDDEN_CHANGES: Do not read comments before the access check. Do not fold this into `readTask`. Do not weaken `boardAccessCheck`.

`createTaskComment` — anchor `createTaskComment`.

- PURPOSE: Add one comment to a task the caller may see.
- PRECONDITIONS: The caller is authenticated. `boardId`, `taskId`, and the text are untrusted.
- POSTCONDITIONS: Calls `requireUser`, then `boardAccessCheck`. Returns «Нет доступа» and writes nothing when the check is false, the caller is `DELETED_USER_ID`, the task is missing, or `task.board` is not `boardId`. Returns «Введите комментарий» and writes nothing when the trimmed text is empty. Otherwise inserts one row with that trimmed text, `author` set to the caller, and `task` set to `taskId`. Leaves `created_at` to the column default and does not set `updated_at`. On success calls `revalidatePath("/", "layout")`.
- INVARIANTS: Never writes before the access check. Never inserts a comment on a task from another board.
- SIDE_EFFECTS: One insert, or no write.
- FORBIDDEN_CHANGES: Do not weaken `boardAccessCheck`. Do not log the text.

`updateTaskComment` — anchor `updateTaskComment`.

- PURPOSE: Replace the text of one comment the caller authored.
- PRECONDITIONS: The caller is authenticated. `boardId`, `taskId`, `commentId`, and the text are untrusted.
- POSTCONDITIONS: Calls `requireUser`, then `boardAccessCheck`. Returns «Нет доступа» and writes nothing when the check is false, the caller is `DELETED_USER_ID`, the task is not on the board, the comment is not on that task, or `comment.author` is not the caller. Returns «Введите комментарий» and writes nothing when the trimmed text is empty. Otherwise sets `text` to the trimmed value and `updated_at` to now. Does not change `author`, `task`, or `created_at`. On success calls `revalidatePath("/", "layout")`.
- INVARIANTS: Board authorship is not enough. A non-author writes nothing.
- SIDE_EFFECTS: That comment's `text` and `updated_at`, or no write.
- FORBIDDEN_CHANGES: Do not weaken `boardAccessCheck`. Do not log the text.

`deleteTaskComment` — anchor `deleteTaskComment`.

- PURPOSE: Delete one comment the caller authored.
- PRECONDITIONS: The caller is authenticated. `boardId`, `taskId`, and `commentId` are untrusted.
- POSTCONDITIONS: Calls `requireUser`, then `boardAccessCheck`. Returns «Нет доступа» and writes nothing when the check is false, the caller is `DELETED_USER_ID`, the task is not on the board, the comment is not on that task, or `comment.author` is not the caller. Otherwise deletes that comment only. On success calls `revalidatePath("/", "layout")`.
- INVARIANTS: Board authorship is not enough. Does not delete the task or any other comment.
- SIDE_EFFECTS: That row deleted, or no write.
- FORBIDDEN_CHANGES: Do not weaken `boardAccessCheck`. Do not delete comments when a member leaves.

### 4. The block lives only in the view

Add `components/task-comments/comment-block.tsx` and render it from `TaskViewDialog` under the description and tags. Do not import it from `TaskFormDialog`.

The field is a `textarea`. The button uses `Plus` while adding and `Save` while editing, both from `lucide-react`, with the tooltips «Добавить» and «Сохранить». Each row uses `User` at the top left beside the username, and the text below with `whitespace-pre-wrap`. When `canModify` is true, the top right has `Pencil` («Редактировать») and a red `Trash2` («Удалить»), the same red as the task trash. Hide both when `canModify` is false. Do not render a time.

Edit state stays in the client. The pencil copies that row's stored text into the field. The row keeps rendering the stored text. Escape, or the same pencil again, clears the field and restores `Plus` without a request. Escape while editing does not dismiss the view. A pencil on another of the caller's comments replaces the draft. Saving calls update; adding calls create. On success, clear the field and return to add. The refreshed props supply the new list. Do not use `useOptimistic`.

A blank check on the client shows «Введите комментарий» under the field before the request. The server refusal uses the same string in that same place, not in `ActionAlert`. «Нет доступа» and a thrown action use `ActionAlert` on the view. A thrown message is replaced with «Не удалось выполнить действие. Попробуйте ещё раз.»

Delete reuses `WarningDialog` with title «Удалить комментарий?», description «Комментарий будет удалён без возможности восстановления.», and confirm «Удалить». Test id `comment-delete-dialog`. While either this warning or the task-delete warning is open, a view dismiss does nothing.

Test ids: `task-comments`, `task-comment-input`, `task-comment-submit`, `task-comment`, `task-comment-author`, `task-comment-text`, `task-comment-edit`, `task-comment-delete`, `task-comment-error`.

### 5. One scroll on the view popup

Pass `max-h-[calc(100dvh-2rem)] overflow-y-auto` on the view's `DialogContent` only. The title row, including the task pencil and trash, is inside that popup, so it scrolls with the description, the tags, and the comments. Do not add a scroll container around the comment list. Do not change the shared dialog component, and do not add this class to the form dialog.

Alternative considered: a sticky title and a scrolling comment list. Rejected. The spec is one scroll for the whole view.

## Risks / Trade-offs

- [A member who leaves freezes their comments] → The spec accepts that. Do not add a moderator path in this change.
- [Escape both cancels edit and closes dialogs] → While a comment is being edited, stop Escape before the dialog handles it.
- [The centered popup grows past the viewport] → The max height is on the view popup itself, not on an inner list.
- [Two warnings could open at once] → Opening the comment warning is independent of the task warning, and either one blocks view dismiss. Do not open one from the other.

## Migration Plan

No migration. The table is already in the database. Rollback is removing the read, the actions, and the view block. Rows written before rollback stay in `comment` and are unused until the feature returns. Nothing rewrites existing rows.
