# Design

## Context

See proposal.md for why. Behavior is in `specs/board-states/spec.md` and `specs/board-page/spec.md`.

`state` in `db/schema.ts` has `title` and `value` as `varchar`, and `board` cascading from `board`. Nothing inserts states. `task.state` references `state.id`. `app/(app)/boards/[boardId]/page.tsx` renders `ShellHeader` with the title in an `h1` of class `min-w-0 w-full`, then an empty `flex-1`. `app/(app)/layout.tsx` puts the sidebar (`w-64 shrink-0`) beside a content column `flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto`. `boardAccessCheck` is unchanged. `renameBoard` in `app/actions/boards.ts` checks access, then the author, and writes only when `board.author` is the caller. `readAccessibleBoard` returns `{ id, title }` and its CONTRACT stays as it is. Dialogs use `components/ui/dialog.tsx`. `CreateBoardDialog` sets `showCloseButton={false}` and keeps a refusal in the dialog. `isUniqueViolation` there recognizes Postgres `23505`. `revalidatePath("/", "layout")` is how board mutations refresh the shell.

## Goals / Non-Goals

**Goals:**

- Store column order in `state.value` as an integer, unique per board, with titles unique per board.
- Insert the next value in one transaction that only the author can commit.
- Scroll the column strip horizontally without moving the sidebar or the board header.

**Non-Goals:**

- Reordering, renaming, or deleting a state. Tasks and tags inside a column. Default states when a board is created.
- Changing the `boardAccessCheck` or `readAccessibleBoard` contracts.

## Decisions

### 1. `state.value` becomes `integer`

In `db/schema.ts`, `value` is `integer().notNull()`. The table callback adds `unique("state_board_title").on(table.board, table.title)` and `unique("state_board_value").on(table.board, table.value)`.

Generate the migration with `db:generate`. The column change must be `ALTER TABLE "state" ALTER COLUMN "value" TYPE integer USING "value"::integer`. If the generator omits `USING`, edit that statement before migrating. Then `db:migrate`.

Alternative considered: keep `varchar` and cast in queries. Rejected. The order is arithmetic, and a string sort treats `"10"` as before `"2"`.

### 2. `addBoardState`

New anchored block in `app/actions/states.ts`. `boardAccessCheck` is not modified.

- PURPOSE: Add one state to a board the caller authored.
- PRECONDITIONS: The caller is authenticated. `boardId` is a number. The title is untrusted. The board may or may not exist.
- POSTCONDITIONS: Calls `boardAccessCheck` first. Returns «Нет доступа» and writes nothing when that check is false, when `board.author` is not the caller, or when the caller is `DELETED_USER_ID`. A title empty after trimming returns «Введите название» and writes nothing. A trimmed title that already exists on that board returns «Состояние с таким названием уже есть» and writes nothing. Otherwise inserts one row with the trimmed title and an integer `value` one greater than the highest `value` on that board, or `1` when there are none. On success calls `revalidatePath("/", "layout")`.
- INVARIANTS: A `board_x_user` row is never enough to insert. The stored title has no surrounding whitespace. The stored value is unique on that board. Existing states are not updated.
- SIDE_EFFECTS: One insert, or no writes. Revalidates the layout only after the insert commits.
- FORBIDDEN_CHANGES: Do not treat membership as permission to add a state. Do not weaken `boardAccessCheck`. Do not assign `value` outside this transaction.

The insert runs in `db.transaction`. Inside it, lock the board row (`SELECT ... FOR UPDATE`), read `board.author` again, and insert only when that author is still the caller. Compute `max(value)` in the same transaction. A `23505` on `(board, title)` returns the duplicate field error. Use the same Postgres code walk as `isUniqueViolation` in `app/actions/boards.ts`, kept local to this file.

Logs: ENTRY, DECISION, EXIT, and ERROR with `userId`, `boardId`, `stateId`, and `reason` (`no_access`, `not_author`, `blank_title`, `duplicate_title`, `inserted`). Do not log the title text.

Return `{ error, reason }` for a refusal and nothing on success. `reason` is `blank_title`, `duplicate_title`, `no_access`, or `not_author`.

### 3. `readBoardStates`

New anchored block in `lib/board-access.ts`. `readAccessibleBoard` is not modified.

- PURPOSE: Return whether the caller authored the board, and that board's states in order.
- PRECONDITIONS: `userId` and `boardId` are numbers. The caller is authenticated. The board may or may not exist.
- POSTCONDITIONS: Calls `boardAccessCheck` first. Returns null when that check is false and does not return states. Otherwise returns `{ isAuthor, states }`. `states` is `{ id, title, value }[]` ordered by `value` ascending. `isAuthor` is true only when `board.author` is `userId` and `userId` is not `DELETED_USER_ID`.
- INVARIANTS: Never returns states when `boardAccessCheck` is false. Never grants access itself.
- SIDE_EFFECTS: None.
- FORBIDDEN_CHANGES: Do not read states before the access check. Do not weaken `boardAccessCheck`. Do not change `readAccessibleBoard`.

Logs: ENTRY, DECISION, EXIT with `userId`, `boardId`, and `reason` (`denied`, `allowed`). No titles.

The page still calls `readAccessibleBoard` for the header title, then `readBoardStates`. A null from either calls `forbidden()`.

### 4. Header control and dialog

The page stays a server component. A client child renders the button and dialog only when `isAuthor` is true. The title `h1` drops `w-full` so the button sits on the right of the same `ShellHeader`. The button is `size="icon"`, `Plus` from `lucide-react`, `aria-label` «Добавить состояние», wrapped in the same `Tooltip` `TruncatedText` already uses. Tooltip text is «Добавить состояние».

The dialog matches `CreateBoardDialog`: `showCloseButton={false}`, title «Добавить состояние», one field labeled «Название», «Отменить» then «Добавить». Enter in the field submits. «Отменить», Escape, and any close clear the draft. Blank and duplicate reasons render under the field. `no_access` and `not_author` render in `ActionAlert`. A thrown error uses `rethrowNavigationError` and then `ACTION_FAILED_MESSAGE` in that alert.

The client may refuse a blank or duplicate against the titles already on the page. The action still decides.

### 5. Column strip

Under the header, one region: `min-h-0 min-w-0 flex-1 overflow-x-auto`. Each column is `h-full w-72 shrink-0`, title at the top via `TruncatedText`, empty body. `w-72` is 18rem for every column.

The content column's `overflow-y-auto` also computes `overflow-x` to `auto`. The strip's `min-w-0` is what keeps that from scrolling the header. Do not change the sidebar. If the header still moves horizontally, add `overflow-x-hidden` on the content column in `app/(app)/layout.tsx` and leave the strip as the only horizontal scroller.

### 6. Docs in the same change

Update `.cursor/rules/01-domain-model.mdc`: `state.value` is the integer column order, unique per board, and `state.title` is unique per board.

Update `docs/architecture/project-graph.xml` in this change. Add `stateTable` at `db/schema.ts#state` and `boardStateActions` at `app/actions/states.ts`, depending on `boardAccess` and writing `stateTable`. Add decision `d-board-states-1`, dated 2026-11-23: `state.value` is an integer order because the column is a sequence; only the author may insert a state, and a member may read the columns.

## Risks / Trade-offs

- [A stored `value` is not an integer] → The migration stops on `USING value::integer`. The app has no insert path today. Fix or delete those rows before migrating, and do not cast them to zero.
- [Two adds pass the title check together] → The unique index returns `23505`, mapped to the same duplicate message. The board-row lock makes the `value` assignment serial.
- [The header scrolls with the columns] → Contain overflow on the strip, and fall back to `overflow-x-hidden` on the content column. Check this in the browser with more columns than fit.
- [Integer ceiling] → `max(value) + 1` can overflow a Postgres integer. Not a practical board size. A failed insert surfaces as the generic alert, not a partial row.

## Migration Plan

1. Change the Drizzle column and the two unique constraints.
2. Generate SQL and confirm the `USING "value"::integer` cast.
3. Run `db:migrate` before the new action is used.
4. Rollback is a reverse migration back to `varchar` plus reverting the action. Do not roll the type back while the app writes integers.
