# Design

## Context

See proposal.md for why. Behavior is in `specs/board-creation/spec.md` and `specs/board-access/spec.md`.

The sidebar button is already «Создать» in `components/board-sidebar/index.tsx`, and `onCreateClick` is empty. «Добавить» is the control inside «Управление доступом» (`components/board-sidebar/owned-board-row.tsx`), not a second sidebar button. This change wires «Создать» and reuses that participant pattern.

`shareBoard` in `app/actions/boards.ts` is the username rule source: trim, exact case-sensitive match, max length 20, reject blank with «Введите имя пользователя», unknown and `DELETED_USER_ID` with «Пользователь не найден», the author with «Этот пользователь уже автор доски», and an existing member with «Уже есть доступ». It can only insert into an existing board the caller authored. `board.title` is nullable. `listVisibleBoards` already shows a null title as «Без названия» and orders authored boards by `created_at` descending, then `id` descending. The client is `db` from `db/index.ts` (`drizzle-orm/node-postgres`). Dialog, button, and `react-hook-form` are already in the sidebar.

## Goals / Non-Goals

**Goals:**

- «Создать» opens one dialog. Confirm writes one `board` row and its initial `board_x_user` rows, or writes nothing.
- The participant block matches the access dialog's field, button, errors, and per-row «Удалить», but the list is a draft until confirm.
- Username eligibility has one implementation shared with `shareBoard`.

**Non-Goals:**

- Default columns, tasks, tags, comments, or a board route. Title clicks stay inert.
- Renaming «Создать». Search, autocomplete, or roles other than author and member.
- Changing `shareBoard`'s observable results, or sorting the access dialog's saved member list (that list stays ordered by username).

## Decisions

### 1. Draft the members, then insert once

The board does not exist while the dialog is open, so «Добавить» cannot call `shareBoard`. The dialog keeps `{ username }[]` in client state, in add order.

«Добавить» trims the input. If that username is already in the draft, it shows «Уже есть доступ» and does not call the server. Otherwise it calls a read-only lookup. Success appends the account's stored username and clears the field. Failure shows that action's Russian error under the field, as the access dialog does.

«Удалить» drops the draft row only. «Отмена», Escape, or dismissing the dialog clears the title and the draft. The dialog uses `showCloseButton={false}` and a footer «Отмена», same as `WarningDialog`.

The title input is not a submit form. The username field is its own `react-hook-form` form, so Enter stages a participant and does not create the board. «Создать» is `type="button"` and is the only control that calls the create action. Enter in the title field does nothing.

Alternative considered: create the board on the first confirm of the title, then call `shareBoard` per name. Rejected. A later rejected name would leave a board behind, which the spec forbids.

### 2. `lookupShareUsername` and `createBoard`

Both are new anchored blocks in `app/actions/boards.ts`. `shareBoard` calls the lookup and then keeps its own "already a member" check and insert. Its Russian results do not change, so its CONTRACT stays as it is.

`lookupShareUsername`:

- PURPOSE: Decide whether a username may be added as a member, without writing.
- PRECONDITIONS: Caller is authenticated. Username is untrusted. No board id is required.
- POSTCONDITIONS: Trims the username. Returns `{ userId, username }` when the account exists, its id is not `DELETED_USER_ID`, and it is not the caller. Otherwise returns the same errors as `shareBoard` for blank, too long, unknown, deleted, and author, and writes nothing.
- INVARIANTS: Never creates a user or a membership. Never treats `deleted_user` as eligible.
- SIDE_EFFECTS: None.
- FORBIDDEN_CHANGES: Do not insert `board_x_user` from this lookup. Do not grant access to a board.

`createBoard`:

- PURPOSE: Let the caller create one board they author, plus memberships for the usernames staged in the dialog.
- PRECONDITIONS: Caller is authenticated. Title and usernames are untrusted.
- POSTCONDITIONS: Trims the title and stores null when it is empty. Resolves every username with `lookupShareUsername` before any insert. Rejects a duplicate in the list with «Уже есть доступ». When every username is eligible, inserts one `board` with `author` set to the caller and one `board_x_user` row per resolved user, in one `db.transaction`. The author gets no membership row. When any username fails, returns that error and leaves no new row. Success calls `revalidatePath("/", "layout")`.
- INVARIANTS: Never inserts the author or `deleted_user` as a member. Never creates a user, column, task, tag, or comment. A rejected username does not leave a board behind.
- SIDE_EFFECTS: One `board` insert and zero or more `board_x_user` inserts, or no writes.
- FORBIDDEN_CHANGES: Do not insert the board before every username has resolved. Do not weaken `boardAccessCheck` so that any authenticated user may write an existing board.

`createBoard` does not call `boardAccessCheck`. That anchor is for a board that already exists. Authorization here is `requireUser()` plus setting `author` to that user. A missing session still redirects to `/login` and writes nothing, same as the other board actions.

Inside the transaction, use the transaction handle for every insert. Throw on a failed insert so the callback does not return normally after a partial write; a normal return commits. Resolve usernames before the transaction so a known rejection never starts a write. If a user disappears between lookup and insert, the thrown failure rolls back and the action returns «Пользователь не найден».

Logs use ids only (`userId`, `boardId`, `targetUserId`, `memberCount`, `reason`). No username list, password, or session token.

### 3. Where the dialog lives

Add `components/board-sidebar/create-board-dialog.tsx` and open it from `components/board-sidebar/index.tsx`. Leave `owned-board-row.tsx` as the access dialog. Copy is Russian: title «Создать доску», field «Имя пользователя», buttons «Добавить», «Удалить», «Отмена», «Создать». No extra explanatory paragraph.

While a lookup or create is in flight, disable «Добавить» and «Создать». A confirm-time error stays in the dialog and keeps the draft so the user can remove the bad row.

### 4. Architecture graph in the same change

Update `docs/architecture/project-graph.xml` in this change. Add a `createBoardDialog` component pointing at `components/board-sidebar/create-board-dialog.tsx`, connected to `boardActions`. Add a decision dated 2026-11-13: initial members are chosen before the board exists and are inserted in the same transaction as the board; a rejected username leaves no board. No new table, column, or migration.

## Risks / Trade-offs

- [Lookup and insert are two steps] → Resolve every username first; insert only inside `db.transaction`; throw so a late failure rolls back.
- [Client sends a forged username list] → `createBoard` resolves each name again and ignores any client-supplied user id.
- [share and create drift apart] → `shareBoard` and `createBoard` both use `lookupShareUsername` for blank, unknown, deleted, and author.
- [Draft order differs from the saved access list] → Accepted. The dialog shows add order. After reload, «Управление доступом» still sorts members by username.
- [A name goes bad while the dialog is open] → Confirm fails with the share error, the dialog stays open, and no board remains.

## Migration Plan

No schema change. Shipping is the new action and dialog. Rollback is reverting that code. Boards created while it is deployed remain normal authored boards and can be removed with the existing delete action.

## Open Questions

None. The sidebar control stays «Создать»; «Добавить» belongs to the participant field.
