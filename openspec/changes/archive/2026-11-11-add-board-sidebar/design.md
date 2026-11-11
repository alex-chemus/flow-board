# Design

## Context

See proposal.md for motivation and `specs/board-access/spec.md` for the behavior. Current code that shapes the approach:

- [db/schema.ts](db/schema.ts) already has `board` (`author` set-default to `DELETED_USER_ID` on user delete) and `board_x_user` (composite primary key, both foreign keys cascade). `tag`, `state`, `task`, and `comment` cascade from `board` or from `task`. `board.title` is nullable. No board rows are seeded.
- [app/layout.tsx](app/layout.tsx) renders the header (`ThemeSelect`, `AuthStatus`) for every page, including login and register. [app/page.tsx](app/page.tsx) is still the create-next-app home page. There is no board UI and no `boardAccessCheck` implementation yet.
- [lib/dal.ts](lib/dal.ts) `requireUser()` is the session gate for server code. [app/actions/auth.ts](app/actions/auth.ts) is the pattern for Server Actions: `"use server"`, anchored blocks, `log()` from [lib/log.ts](lib/log.ts), Russian `{ error }` results.
- shadcn style is `base-vega` on `@base-ui/react`. [components/ui/button.tsx](components/ui/button.tsx) exists. Dropdown menu and dialog do not.

## Goals / Non-Goals

**Goals:**

- One server query splits visible boards into authored and shared, with no duplicates.
- Author-only and member-only mutations are rejected on the server even when the control is hidden.
- Sharing writes only `board_x_user`. Deleting a board deletes the `board` row and lets the existing foreign keys remove the rest.

**Non-Goals:**

- A board-creation action, a board route, or columns and tasks.
- Roles other than author and member.
- A live push when someone else gains or loses a board. The other user's next sidebar load is enough.
- A confirmation dialog when removing a member from the access dialog.

## Decisions

### 1. Route group `(app)` keeps the sidebar off login and register

Move the home page to `app/(app)/page.tsx`. Add `app/(app)/layout.tsx` that calls `requireUser()`, loads the two lists, and renders a left column plus `children`. The root layout keeps the header, so login and register stay header-only and never run the board query.

Alternative considered: a pathname check inside the root layout. Rejected. The root layout wraps the public pages, and a client pathname check would still tempt the board query onto those routes.

### 2. Server layout, client row

`app/(app)/layout.tsx` stays a Server Component and passes plain board data into `app/components/board-sidebar.tsx` (`"use client"`). «Создать» and each title are buttons whose `onClick` is an empty function. The «⋯» button (`aria-label="Действия с доской"`) opens a menu and does not activate the title handler.

Owned rows get «Удалить» and «Управление доступом». Shared rows get «Покинуть доску». Add dropdown-menu and dialog with `npx shadcn@latest add dropdown-menu dialog` so they match `base-vega`. Do not paste a Radix source.

The access dialog receives the member list with the owned board (`userId`, `username`). After a successful action, `revalidatePath("/", "layout")` refreshes the sidebar. There is no separate fetch when the dialog opens.

### 3. Queries

Use the installed Drizzle client in [db/index.ts](db/index.ts).

- Owned: `board.author = userId`, order `created_at` descending with nulls last, then `id` descending.
- Shared: membership join where `board_x_user.user_id = userId` and `board.author <> userId`, same order.
- Members for an owned board: `board_x_user` joined to `user` on `user_id`, excluding `DELETED_USER_ID` from being addable later, but listing whatever rows exist except we simply list all membership usernames.

A null `title` is rendered as «Без названия». An empty section still renders its heading and «Нет досок».

### 4. Anchors

All six blocks live with the board actions / query module, call `log()` with ids only, and use this contract shape.

`boardAccessCheck` in `lib/board-access.ts`:

- PURPOSE: Determine whether a user may read or write a given board.
- PRECONDITIONS: `userId` and `boardId` are numbers. The board may or may not exist.
- POSTCONDITIONS: Returns true iff that user is `board.author` or has a `board_x_user` row for that board. A missing board returns false.
- INVARIANTS: Never grants access from anything other than authorship or `board_x_user` membership.
- SIDE_EFFECTS: None.
- FORBIDDEN_CHANGES: Do not weaken this to any authenticated user or add an admin bypass without a semantic-graph decision.

`listVisibleBoards`:

- PURPOSE: Return the current user's authored boards and shared boards for the sidebar.
- PRECONDITIONS: `userId` is an authenticated user id.
- POSTCONDITIONS: `owned` is boards authored by that user. `shared` is boards they belong to and did not author. Both are ordered by `created_at` desc, then `id` desc. No other board is returned. Owned boards include their member usernames.
- INVARIANTS: An authored board is never also returned in `shared`.
- SIDE_EFFECTS: None.

`deleteBoard`:

- PURPOSE: Let the author delete one board.
- PRECONDITIONS: Caller is authenticated. The warning dialog has already been confirmed in the UI; this action does not repeat that prompt.
- POSTCONDITIONS: If the caller is `board.author`, the `board` row is deleted. Foreign keys cascade shares, tags, states, tasks, and comments. Otherwise nothing is deleted.
- INVARIANTS: A non-author cannot delete the board. Children are not deleted by hand.
- SIDE_EFFECTS: Deletes one `board` row when authorized.
- FORBIDDEN_CHANGES: Do not cascade-delete board content as a side effect of removing a share. Do not allow a member to delete.

`shareBoard`:

- PURPOSE: Let the author add one user to `board_x_user` by username.
- PRECONDITIONS: Caller is authenticated. Username is untrusted.
- POSTCONDITIONS: Trims the username and looks it up with an exact, case-sensitive match. Inserts one `board_x_user` row only when the caller is the author, the account exists, its id is not `DELETED_USER_ID`, it is not the author, and it is not already a member. Otherwise returns a Russian error and inserts nothing: blank input, «Пользователь не найден» (unknown and the sentinel), «Этот пользователь уже автор доски», «Уже есть доступ». A unique-constraint race is the same already-has-access error.
- INVARIANTS: Never inserts the author or `deleted_user`. Never creates a user.
- SIDE_EFFECTS: At most one `board_x_user` insert.
- FORBIDDEN_CHANGES: Do not grant access to a non-author caller.

`revokeBoardShare`:

- PURPOSE: Let the author remove one member's access.
- PRECONDITIONS: Caller is authenticated.
- POSTCONDITIONS: If the caller is the author, deletes that member's `board_x_user` row when it exists. Does not delete the board, tasks, tags, states, comments, or other memberships. A missing membership leaves the board unchanged.
- INVARIANTS: Only the author can revoke. Revoke never deletes board content.
- SIDE_EFFECTS: Deletes at most one `board_x_user` row.
- FORBIDDEN_CHANGES: Do not cascade-delete the board's own content when a share is removed.

`leaveBoard`:

- PURPOSE: Let a non-author member remove their own access.
- PRECONDITIONS: Caller is authenticated. The warning dialog has already been confirmed in the UI.
- POSTCONDITIONS: If the caller has a `board_x_user` row and is not the author, that row is deleted. If the caller is the author or has no row, nothing is deleted.
- INVARIANTS: Leave never deletes the board or another user's membership.
- SIDE_EFFECTS: Deletes at most the caller's `board_x_user` row.
- FORBIDDEN_CHANGES: Do not offer leave as a way for the author to drop the board.

Every mutation calls `boardAccessCheck` before the stricter author or member rule. `requireUser()` runs first; a missing session redirects to `/login` and writes nothing. Actions return `{ error: string } | undefined`, matching auth.

### 5. Dialog copy

Delete warning: the board disappears for the author and every member, together with access, columns, tasks, and comments. Buttons «Отмена» and «Удалить».

Leave warning: the user loses access; the board remains for the author and other members. Buttons «Отмена» and «Покинуть».

Access dialog: field label «Имя пользователя», button «Добавить», each member row has «Удалить» with no extra warning. All copy is Russian.

### 6. Architecture graph in the same change

Update [docs/architecture/project-graph.xml](docs/architecture/project-graph.xml):

- Components: `boardAccess` (`lib/board-access.ts`), `boardSidebar` (`app/components/board-sidebar.tsx`), `boardActions` (`app/actions/boards.ts`), `boardSharing` (`db/schema.ts#board_x_user`).
- Connections: `boardActions` depends on `boardAccess`, `dataAccessLayer`, and `structuredLogging`; `boardActions` reads and writes `boardSharing` and the `board` table; `boardSidebar` depends on `boardActions`.
- Decision dated 2026-11-10: a sidebar separates boards the user authored from boards shared with them; only the author deletes a board or edits `board_x_user`; a member may only remove their own share; «Создать» and title clicks are inert until a later change.

## Risks / Trade-offs

- [Delete and leave are destructive] → Both require a dialog confirmation. The server still checks author versus member.
- [Two users add the same member at once] → The composite primary key rejects the second insert, and the action reports «Уже есть доступ».
- [Author also has a membership row] → The shared query excludes boards they authored, so the sidebar shows one row. The access dialog can still list and remove that extra row; authorship remains.
- [Another user's sidebar is stale until reload] → Accepted. No realtime channel exists.
- [«Создать» and titles look active but do nothing] → Accepted. The handlers stay empty on purpose.
- [shadcn CLI output differs from Radix examples] → Use the generated components and their prop types.

## Migration Plan

No schema migration. Shipping is the route group, the sidebar, the actions, and the graph entry. Rollback is reverting those files. Existing boards, if any, stay in the database.

## Open Questions

None. Board creation and the board page stay out of scope.
