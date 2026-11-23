# Proposal

## Why

A board the user can open still has an empty body. The `state` table already exists, but nothing creates a column or shows one, so a board cannot hold ordered states.

## What Changes

- Show each state of an open board as a fixed-width column under the board header, ordered by `state.value`. The column title is the state title. The column body stays empty: no tasks and no tags.
- When the columns are wider than the content area, that area scrolls horizontally. The sidebar stays put, and the board header, including its add control, stays put.
- The author sees a «+» on the right of the board header. Its tooltip is «Добавить состояние». A member who is not the author sees the same columns and does not see the button.
- The button opens a dialog with a title field and «Добавить» and «Отменить». A new state's `value` is one greater than the highest `value` on that board, or `1` when the board has none.
- A blank or whitespace-only title is refused. A title that matches another state on the same board after trimming, including letter case, is refused. Surrounding whitespace is not stored.
- **BREAKING** `state.value` changes from `varchar` to `integer`. It is the column order, not a label.
- Creating a board still creates no states. Reordering, renaming, and deleting a state are out of scope, as are tasks inside a column.

## Capabilities

### New Capabilities

- `board-states`: Columns for a board's states, their order, and the author's dialog for adding one.

### Modified Capabilities

- `board-page`: The area under the board header shows that board's state columns. It no longer stays blank, and it still shows no tasks or tags.

## Impact

- `db/schema.ts`: `state.value` becomes `integer`, with unique `(board, title)` and unique `(board, value)`. A new migration converts the column with `USING value::integer`. The app does not insert states today; a non-numeric existing value stops the migration.
- New server action to insert a state, and a read of a board's states after the existing access check. Only the author may insert. A member may read.
- `app/(app)/boards/[boardId]/page.tsx` gains the add control, the dialog, and the scrolling column strip. The sidebar layout is unchanged.
- `openspec/specs/board-page/spec.md` requirement that the body shows no columns.
- `.cursor/rules/01-domain-model.mdc` and `docs/architecture/project-graph.xml` record the integer order and the author-only insert.
- Browser checks and an e2e scenario for the author and for a member.
