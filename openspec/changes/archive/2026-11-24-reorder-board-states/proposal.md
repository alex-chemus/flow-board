# Proposal

## Why

A board's columns appear in the order they were added, and that order cannot be changed. The author can append a state, but cannot move an existing column left or right, so the board stays stuck in creation order.

## What Changes

- The author sees a pencil control immediately to the left of «+» on the board header. Its tooltip is «Редактировать». A member who did not author the board does not see it. The control is also hidden when the board's author is the sentinel deleted account, same as «+».
- Activating the pencil opens a dialog titled «Редактировать». The dialog lists that board's columns in their current order. Each row shows a six-dot vertical grip and the column title. Dragging starts from the whole row, including the title and the grip.
- Dragging a handle reorders the list inside the dialog. Nothing is stored until the author activates «Сохранить». «Отменить» and dismissing the dialog close it and leave the stored order unchanged. When the order is unchanged, «Сохранить» closes the dialog and writes nothing.
- «Сохранить» after a real reorder stores the new order. Columns on the board then appear in that order for the author and for every member. New states still append at the right.
- A user who did not author the board cannot reorder, including a member. The refusal is «Нет доступа». A signed-out visitor is sent to the login page.
- When saving throws, the dialog stays open and shows «Не удалось выполнить действие. Попробуйте ещё раз.» The thrown message is not shown.
- Renaming a column, deleting a column, and dragging columns on the board itself are out of scope. The dialog does not edit titles.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `board-states`: The author can open «Редактировать» beside «+» and change column order by dragging. The new order is stored only on «Сохранить». Cancel discards it. A member sees the resulting columns and cannot reorder them.

## Impact

- **UI**: a new control beside `components/add-state-control.tsx`, opened from `app/(app)/boards/[boardId]/page.tsx` only when the viewer authored the board. Copy stays Russian. The dialog reuses the existing dialog, button, tooltip, and alert.
- **Dependency**: `@dnd-kit/react` and `@dnd-kit/helpers` for the list inside the dialog. No other drag surface is added.
- **Server**: one new action rewrites `state.value` for the states of a board the caller authored, then revalidates the layout. No new table, column, or migration. `state.value` is already the integer column order and stays unique per board.
- **Anchors**: a new reorder anchor with a CONTRACT and structured logs. It calls `boardAccessCheck`, then requires the caller to be `board.author`. `boardAccessCheck` is not weakened. `addBoardState` stays append-only.
- **Docs**: record the reorder action in `docs/architecture/project-graph.xml` in this same change.
- **Tests**: an e2e scenario for save, cancel, and a member who does not see the control.
