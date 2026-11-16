# Proposal

## Why

A signed-in user can create a board with an optional title, but cannot change that title afterward. Under «Мои доски» the only row actions are «Удалить» and «Управление доступом». A blank title is already stored as no title and shown as «Без названия»; renaming should keep that rule.

## What Changes

- Each owned board's menu gains «Переименовать» as its first item. «Удалить» and «Управление доступом» stay. Shared boards under «Общие» do not gain this item.
- Choosing «Переименовать» replaces that row's title with a text field, a cancel cross, and a confirm checkmark. The cross sits to the left of the checkmark. The field starts with the stored title, or empty when the board has none. The «⋯» menu stays on the row.
- The checkmark and Enter save the title. The cross and Escape close the field and leave the stored title unchanged.
- Only one owned board shows the rename field at a time. Choosing «Переименовать» on a second board closes the first board's field and leaves that first board's stored title unchanged. The second board then shows the field.
- A value that is empty after trimming is stored as no title and shown as «Без названия». A non-empty value is stored without surrounding whitespace. Board order, memberships, columns, tasks, and comments stay as they are.
- Only the author can rename. A member's request does not change the title. The title button itself still does not navigate.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `board-access`: an owned board's menu offers «Переименовать», which edits that board's title in place. A cross to the left of the checkmark cancels, as Escape does. A blank title remains "no title". Shared boards do not offer rename.

## Impact

- **UI**: `components/board-sidebar/owned-board-row.tsx` swaps the title control for an input, a cancel cross, and a check button while renaming. The cross is left of the checkmark. `components/board-sidebar/index.tsx` holds the single id of the board being renamed, so opening rename on a second owned board closes the first without saving. Copy stays Russian. `shared-board-row.tsx` is unchanged. No new shadcn component; the row already uses the dropdown menu and button.
- **Server**: one new action updates `board.title` for a board the caller authored, then revalidates the sidebar. No new table, column, or migration. `board.title` is already a nullable varchar. `boardLabel` already renders a null title as «Без названия».
- **Anchors**: a new `renameBoard` anchor with a CONTRACT and structured logs. It calls `boardAccessCheck`, then requires the caller to be `board.author`, same as delete and share. `boardAccessCheck` is not weakened.
- **Docs**: record the rename action in `docs/architecture/project-graph.xml` in this same change. `boardActions` already writes `boardTable`.
- **Out of scope**: renaming from «Общие», a separate dialog, a maximum title length, unique titles, roles beyond author and member, and live updates to another user's open sidebar.
