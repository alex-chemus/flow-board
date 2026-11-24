# Design

## Context

See proposal.md for why. Behavior is in `specs/board-states/spec.md`.

`state.value` is already an integer, unique per `(board, value)`, and columns render in ascending `value`. `addBoardState` in `app/actions/states.ts` appends `max(value) + 1` inside a transaction that locks the board row with `FOR UPDATE`. Its CONTRACT is unchanged: it still does not update existing states. `readBoardStates` already returns `{ id, title, value }[]` in that order and `isAuthor`. The board page shows `AddStateControl` only when `isAuthor` is true. Dialogs use `components/ui/dialog.tsx` (`@base-ui/react`). The add dialog sets `showCloseButton={false}` and keeps a refusal in `ActionAlert`. `unique("state_board_value")` is not deferrable, so Postgres checks it at the end of each statement.

## Goals / Non-Goals

**Goals:**

- Keep the new order in component state until «Сохранить», then rewrite `state.value` in one statement.
- Let a drag start from the whole row, and limit the write to the author.

**Non-Goals:**

- Changing the `addBoardState`, `readBoardStates`, or `boardAccessCheck` contracts. A migration. Renaming or deleting a state. Dragging a column on the board. A second drag library.

## Decisions

### 1. `@dnd-kit/react` inside the dialog

Install `@dnd-kit/react` and `@dnd-kit/helpers`. A client component `components/edit-states-control.tsx` owns the pencil, the dialog, and the list. `useSortable` puts both `ref` and `handleRef` on the row, so the whole row is the drag source. `move` from `@dnd-kit/helpers` updates the local array on drag end.

The grip is `GripVertical` from `lucide-react` (six dots in a column). It is a visual mark inside the row, not a separate drag control. The pencil is `PencilIcon`, `size="icon"`, `variant="outline"`, `aria-label` «Редактировать», tooltip «Редактировать», `data-testid="edit-states"`. It is the sibling rendered immediately before `AddStateControl`, inside a `flex` group with a gap, only when `isAuthor` is true. The page passes `{ id, title }[]` from `readBoardStates`.

The dialog matches the add dialog: `showCloseButton={false}`, title «Редактировать», «Отменить» then «Сохранить». Opening copies the server list into local state. «Отменить», Escape, and the overlay close and drop that copy. Titles use `TruncatedText`. Dragging the title starts the same drag as dragging the grip.

Alternative considered: `@hello-pangea/dnd`. Rejected. It fits one list, and a later drag of tasks between columns would add a second library. The current `@dnd-kit/react` line replaces `@dnd-kit/core`.

### 2. `reorderBoardStates`

New anchored block in `app/actions/states.ts`. `boardAccessCheck` is not modified.

- PURPOSE: Replace the column order of a board the caller authored.
- PRECONDITIONS: The caller is authenticated. `boardId` is a number. The ordered ids are untrusted. The board may or may not exist.
- POSTCONDITIONS: Calls `boardAccessCheck` first. Returns «Нет доступа» and writes nothing when that check is false, when `board.author` is not the caller, or when the caller is `DELETED_USER_ID`. Returns the failure alert and writes nothing when the ids are not exactly the current set of states on that board (a duplicate, a missing id, or an id from another board). Otherwise, in one transaction, sets `value` to `1..n` in the submitted order. On success calls `revalidatePath("/", "layout")`.
- INVARIANTS: A `board_x_user` row is never enough to reorder. The write is one statement. That statement first sets `value` to `-id`, then assigns `1..n`. A direct assignment collides because `state_board_value` is checked row by row. Titles are not changed. States are not inserted or deleted. `addBoardState` still appends after the new maximum.
- SIDE_EFFECTS: One update of existing rows, or no writes. Revalidates the layout only after the update commits.
- FORBIDDEN_CHANGES: Do not treat membership as permission to reorder. Do not weaken `boardAccessCheck`. Do not update `value` outside this transaction or in more than one statement.

Inside `db.transaction`, lock the board row (`SELECT ... FOR UPDATE`), read `board.author` again, and load the state ids for that board. Compare them to the submitted ids as a set. Assign `value` in one statement scoped by `state.board`: a data-modifying CTE sets `value` to `-id`, then `UPDATE ... FROM (VALUES ...)` sets `1..n`. A lone `UPDATE ... FROM (VALUES ...)` is not enough. Postgres checks `state_board_value` row by row, so swapping `1` and `2` fails on the temporary duplicate. Do not issue one `UPDATE` per row.

Logs: ENTRY, DECISION, EXIT, and ERROR with `userId`, `boardId`, and `reason` (`no_access`, `not_author`, `stale_columns`, `reordered`). Do not log titles.

Return `{ error, reason }` for a refusal and nothing on success. `reason` is `no_access`, `not_author`, or `stale_columns`. `error` is «Нет доступа» for the first two and «Не удалось выполнить действие. Попробуйте ещё раз.» for `stale_columns`.

The client calls the action only when the local id order differs from the order passed in. An equal order closes the dialog and does not call. `no_access` and `not_author` render in `ActionAlert` and leave the dialog open. `stale_columns` uses the same alert. A throw uses `rethrowNavigationError` and then `ACTION_FAILED_MESSAGE`. The thrown message is not shown.

### 3. Docs in the same change

`docs/architecture/project-graph.xml` gains a component `editStatesControl` at `components/edit-states-control.tsx`, a `depends-on` connection to `boardStateActions`, and decision `d-board-states-2`: reordering rewrites `state.value` to `1..n` in one `UPDATE` inside the author transaction, because `state_board_value` is not deferrable. `boardStateActions` already writes `stateTable`; do not add a second write edge for the same action file.

## Risks / Trade-offs

- [Drag feedback is a fixed popover, so dialog overflow does not clip it] → While a row is dragging, clip it to the dialog rectangle with `clip-path`. The dialog also sets `overflow-hidden`.
- [Two tabs save different orders] → The second save sees a different id set only when a column was added or removed. A pure reorder of the same ids still commits and last-write wins. That matches a single author.
- [Renumbering `value` to `1..n` drops gaps] → Nothing else stores `value`. Tasks point at `state.id`. The next `addBoardState` still uses `max(value) + 1`.

## Migration Plan

No schema change. Install the two packages, ship the control and the action together. Rollback removes the control and the action; any order already saved remains a valid ascending `value`.
