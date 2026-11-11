# Tasks

## 1. Dialog and menu primitives

- [x] 1.1 Add dropdown-menu and dialog with `npx shadcn@latest add dropdown-menu dialog` so they match style `base-vega`. Verify `components/ui/dropdown-menu.tsx` and `components/ui/dialog.tsx` exist, import from `@base-ui/react`, and do not import `radix-ui`.

## 2. Board access check

- [x] 2.1 Add `lib/board-access.ts` with the `boardAccessCheck` anchor and CONTRACT from design.md Decision 4. It returns true only when `userId` is `board.author` or has a `board_x_user` row, and false when the board is missing. Log ENTRY, DECISION, EXIT, and ERROR with ids only via `lib/log.ts`. Verify by reading the anchor: the CONTRACT matches Decision 4 and the function does not grant access any other way.

## 3. Visible boards

- [x] 3.1 Add `listVisibleBoards` (anchor and CONTRACT from design.md Decision 4) that returns `owned` (author = user, with member `userId` and `username`) and `shared` (member and not author). Order both by `created_at` descending, nulls last, then `id` descending. Verify by reading the query: an authored board is excluded from `shared`, and no unscoped board select exists.

## 4. Board mutations

- [x] 4.1 Add `app/actions/boards.ts` with `deleteBoard`, `shareBoard`, `revokeBoardShare`, and `leaveBoard`. Each calls `requireUser()` and `boardAccessCheck` before its stricter rule, uses the CONTRACT from design.md Decision 4, and logs with ids only. `deleteBoard` deletes the `board` row only for the author and does not hand-delete children. `shareBoard` trims the username, matches it exactly, rejects blank input, unknown users, `DELETED_USER_ID` (same not-found message), the author, and existing members (including a unique-constraint race). `revokeBoardShare` deletes only that member's `board_x_user` row. `leaveBoard` deletes only the caller's row and refuses when the caller is the author. Successful mutations call `revalidatePath("/", "layout")`. Verify by reading each anchor: non-authors cannot delete or edit membership, leave does not delete the board, and share never inserts the author or the sentinel.

## 5. Sidebar

- [x] 5.1 Move `app/page.tsx` to `app/(app)/page.tsx` and add `app/(app)/layout.tsx` that calls `requireUser()`, loads `listVisibleBoards`, and renders a left column plus `children`. Leave `app/login/page.tsx` and `app/register/page.tsx` outside the group so they keep the root header and do not load boards. Verify by reading the tree: the home page is under `(app)`, and login and register are not.
- [x] 5.2 Add client component `app/components/board-sidebar.tsx`. «Создать» is the first control and its click handler is empty. Each title click handler is empty. A null title renders «Без названия». Headings are «Мои доски» then «Общие»; an empty section shows «Нет досок». «⋯» (`aria-label="Действия с доской"`) opens «Удалить» and «Управление доступом» for owned boards, and only «Покинуть доску» for shared boards. Delete and leave open the warning dialogs from design.md Decision 5 and call their actions only on confirm. The access dialog lists member usernames, adds by username, and removes a member with «Удалить» and no extra warning. All copy is Russian. Verify by reading the component: both inert handlers are empty functions, both warnings require confirm, and shared rows have no delete or access item.

## 6. Architecture graph

- [x] 6.1 Update `docs/architecture/project-graph.xml` in this same change with the components, connections, and 2026-11-10 decision from design.md Decision 6. Verify by reading the graph for `boardSidebar`, `boardActions`, `boardAccess`, `boardSharing`, and that decision summary.

## 7. Integration

- [x] 7.1 In the browser, exercise `specs/board-access/spec.md`: the sidebar is on the signed-in home page and absent on `/login` and `/register`; «Создать» and a title click do not navigate or change data; owned boards are above shared boards with no duplicate; an empty section says «Нет досок»; a null title shows «Без названия»; delete and leave warn and cancel leaves data unchanged; confirming delete removes the board; confirming leave removes only that membership; the access dialog adds an exact username, rejects unknown, sentinel, author, and existing members, and remove drops only that membership. Verify each scenario that the seeded data can exercise, and state any scenario that needs a board row the app cannot create yet.
