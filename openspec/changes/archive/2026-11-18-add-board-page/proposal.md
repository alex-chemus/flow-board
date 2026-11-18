# Proposal

## Why

A signed-in user can see boards in the sidebar but cannot open one. The home page is still the create-next-app scaffold, and a direct link to a board the user cannot access has no page of its own.

## What Changes

- **BREAKING** Activating a board title in the sidebar opens that board. It no longer does nothing.
- Add a board page at `/boards/[boardId]` with its own header, matching the app header, and the board title on the left. The page body stays empty: no columns, tasks, or tags.
- On `/`, before a board is open, show «Выберите или создайте доску, чтобы начать работать» in the content area. The app header and the sidebar stay.
- Highlight the open board's sidebar row, in «Мои доски» or «Общие». No row is highlighted on `/` or on the forbidden page.
- Add a forbidden page for a direct link to a board the user cannot access. The app header and the sidebar stay. The board header and the board title are not shown.
- An unauthenticated visit still redirects to login. After a board is created, the author is taken to that board's page. A refused create stays in the dialog.
- When the author deletes the board they are viewing, or a member leaves the board they are viewing, the home page opens. Deleting or leaving a board that is not open does not change the page. Cancel and a refusal do not either.

## Capabilities

### New Capabilities

- `board-page`: The empty board page, its header, the home prompt, the highlighted sidebar row, and the forbidden page for a board the user cannot open.

### Modified Capabilities

- `board-access`: The board title in the sidebar opens `/boards/[boardId]` instead of doing nothing. Rename, delete, access, and leave stay menu actions. The «Создать» button still only opens the dialog. Confirming deletion or leave of the open board opens the home page.
- `board-creation`: A successful create opens the new board's page. It still creates no columns, tasks, tags, or comments. A refused create still does not navigate.

## Impact

- New route `app/(app)/boards/[boardId]/page.tsx`, home content in `app/(app)/page.tsx`, and `app/(app)/forbidden.tsx`.
- Sidebar title controls in `components/board-sidebar/owned-board-row.tsx` and `components/board-sidebar/shared-board-row.tsx` become links. The rename field stays a form.
- `createBoard` redirects to `/boards/[id]` on success. The creation dialog follows that redirect. A returned error still leaves the dialog open.
- After a successful delete or leave, the sidebar row opens `/` when that board's page is the current page. `deleteBoard` and `leaveBoard` themselves do not redirect.
- A new read of an accessible board's title, gated by the existing `boardAccessCheck`. That anchor's contract does not change.
- `next.config.ts` enables `experimental.authInterrupts` so `forbidden()` renders `forbidden.tsx`.
- `docs/architecture/project-graph.xml` records the board page and the decision that an inaccessible board URL renders inside the shell without the title.
- No schema change, no new table, and no columns or tasks.
