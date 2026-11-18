# Design

## Context

See proposal.md for why. Behavior is in `specs/board-page/spec.md` and `specs/board-access/spec.md`.

The app header is the full-width bar in `app/layout.tsx` (`flex items-center justify-end gap-3 border-b border-zinc-200 px-6 py-3 dark:border-zinc-800`) with `ThemeSelect` and `AuthStatus`. `app/(app)/layout.tsx` renders the sidebar and a content column under that header, and calls `requireUser()`. `app/(app)/page.tsx` is still the create-next-app scaffold. `components/board-sidebar/board-title.ts` exports an empty `onTitleClick` and `boardLabel`, which shows «Без названия» for a null or blank title. Owned and shared rows use that click handler on a ghost `Button`. The ghost variant already uses `hover:bg-muted` and `dark:hover:bg-muted/50`.

`boardAccessCheck` in `lib/board-access.ts` returns true only for the author or a `board_x_user` member, and false when the board is missing. Its CONTRACT stays as it is. `requireUser()` redirects to `/login`. `createBoard` inserts the board, calls `revalidatePath("/", "layout")`, and returns without the new id; the dialog then closes on the same page. `board-creation` currently forbids that navigation. Delete, leave, and rename already call `revalidatePath("/", "layout")`.

Next.js 16.3.6 renders `forbidden.tsx` only when `experimental.authInterrupts` is enabled. `forbidden()` throws and the nearest `forbidden.tsx` replaces that segment. `app/(app)/error.tsx` already shows that a file in `(app)` keeps the sidebar.

## Goals / Non-Goals

**Goals:**

- Open `/boards/[boardId]` from either sidebar list, with a content-column header and an empty body.
- Show the home sentence on `/`, with no board header and no highlighted row.
- Highlight exactly the open board's row, including while its rename field is open.
- Show one forbidden page for no access, a missing board, and an id that is not a positive whole number, without the title.

**Non-Goals:**

- Columns, tasks, tags, or a document title that contains the board name.
- The «Создать» button still only opens the dialog. Cancel and a refused create still do not open a board.
- Changing the `boardAccessCheck`, `deleteBoard`, or `leaveBoard` contracts. Deleting or leaving a board that is not the open one does not change the page.

## Decisions

### 1. The board header lives in the page, under the app header

`app/(app)/boards/[boardId]/page.tsx` is a server component. It renders a second bar in the content column, then an empty `flex-1` region. There is no `layout.tsx` under `[boardId]`, so a forbidden result replaces the board header with the rest of the page.

Add `components/shell-header.tsx` with the shared bar classes. The root header uses it with `justify-end` and keeps `ThemeSelect` and `AuthStatus`. The board header uses it with a single truncated title on the left and no controls on the right. The title is `boardLabel(title)`.

Move `boardLabel` to `lib/board-label.ts` and delete `onTitleClick`. The page and the sidebar both import `boardLabel`.

Alternative considered: put the title in the app header. Rejected. That header sits above the sidebar and is shared with login. The board page owns its own bar.

### 2. `readAccessibleBoard`

New anchored block in `lib/board-access.ts`. `boardAccessCheck` is not modified.

- PURPOSE: Return the id and title of a board the caller may see.
- PRECONDITIONS: `userId` and `boardId` are numbers. The caller is authenticated. The board may or may not exist.
- POSTCONDITIONS: Calls `boardAccessCheck` first. Returns `{ id, title }` only when that check is true and the row is still present. Otherwise returns null and does not return a title.
- INVARIANTS: Never returns a title when `boardAccessCheck` is false. Never grants access itself.
- SIDE_EFFECTS: None.
- FORBIDDEN_CHANGES: Do not read the title before the access check. Do not weaken `boardAccessCheck`.

Logs: ENTRY, DECISION, EXIT with `userId`, `boardId`, and `reason` (`denied`, `missing_after_check`, `allowed`). No title text. `boardAccessCheck` already logs its own denial.

The page calls `requireUser()` before any `forbidden()`, including for a bad id, so a signed-out visitor is redirected to `/login`. A positive whole number is one or more digits, no leading zero, and at most `2147483647`. Anything else, a null read, or a failed check calls `forbidden()`.

### 3. Forbidden file inside the authenticated shell

Enable `experimental.authInterrupts` in `next.config.ts`. Add `app/(app)/forbidden.tsx`, styled like `app/not-found.tsx`: «Доска недоступна», «У вас нет доступа к этой доске.», and «На главную». No «Повторить». No board title.

The same page covers no membership, a missing board, and an id that is not a positive whole number. A path that is not under `/boards/` still uses `app/not-found.tsx` and does not enter this file.

Alternative considered: return the message from the page without `forbidden()`. Rejected. The app already uses a file convention for not-found and render errors, and this page is the 403. Alternative considered: `notFound()` when the row is missing. Rejected. It would tell the caller the board does not exist, and the root not-found page does not keep the sidebar.

### 4. Sidebar links and the selected row

In both `owned-board-row.tsx` and `shared-board-row.tsx`, the title control is a ghost `Button` with `render={<Link href={/boards/${id}} />}`. The «⋯» menu stays a menu. While renaming, the owned row still renders the form instead of the link.

The sidebar is already a client component. A row is current when `usePathname()` is exactly `/boards/${id}`. That title link gets `aria-current="page"`, `bg-muted`, and `dark:bg-muted/50`. While that board is renaming, the same classes stay on the row, because the form replaces the link. On `/` and on the forbidden page no row matches, so nothing is highlighted.

### 5. Home copy replaces the scaffold

`app/(app)/page.tsx` becomes a centered sentence in a `flex-1` column: «Выберите или создайте доску, чтобы начать работать». No board header.

### 6. Architecture graph in the same change

Update `docs/architecture/project-graph.xml` in this change. Add `boardPage` at `app/(app)/boards/[boardId]/page.tsx`, depending on `boardAccess` and `dataAccessLayer`, and `forbiddenPage` at `app/(app)/forbidden.tsx`. Add decision `d-board-page-1`, dated 2026-11-17: a title click opens `/boards/[id]`; an inaccessible, missing, or non-numeric board URL renders the forbidden page inside the app header and sidebar and does not reveal the title. No new table.

### 7. A successful create opens the new board

`createBoard` already holds the new id inside the action. On success, after `revalidatePath("/", "layout")`, it calls `redirect(`/boards/${boardId}`)`. Update that anchor's CONTRACT POSTCONDITIONS to say so. A rejection still returns `{ error }` and does not redirect. Do not redirect before the transaction commits. Do not call `boardAccessCheck` from `createBoard`: the board did not exist yet, and the page opened by the redirect reads it through `readAccessibleBoard`.

`components/board-sidebar/create-board-dialog.tsx` already rethrows a navigation error, so the dialog does not need its own router call. `handleOpenChange(false)` runs only when the action returns without redirecting. A returned error still stays in the dialog.

Alternative considered: return the id and call `router.push` in the dialog. Rejected. The action is what knows the id, and the dialog already treats a redirect as navigation.

Record decision `d-board-page-2`, dated 2026-11-17, in `docs/architecture/project-graph.xml`: a successful create opens `/boards/[id]` for that board.

### 8. Deleting or leaving the open board opens home

`deleteBoard` and `leaveBoard` keep their current CONTRACT text. They still delete or drop the membership and call `revalidatePath("/", "layout")`. They do not redirect, because they do not know which page is open.

After a successful `deleteBoard` in `components/board-sidebar/owned-board-row.tsx`, if `usePathname()` is exactly `/boards/${id}`, call `router.push("/")`. Do the same after a successful `leaveBoard` in `components/board-sidebar/shared-board-row.tsx`. If the path is anything else, do not navigate. A returned error and cancel do not navigate. The menu items still only open their warnings.

Record decision `d-board-page-3`, dated 2026-11-17: deleting or leaving the board that is open sends that user to `/`. Another user's loss of access while the page stays open still renders the forbidden page.

## Risks / Trade-offs

- [authInterrupts is experimental in Next.js 16.3.6] → The flag exists only so this 403 renders. The page calls `forbidden()` before it renders a title, so a failed boundary still must not paint the title. Verify the shell in the browser.
- [The title is a second query after the check] → If the board disappears between them, the read returns null and the forbidden page is shown.
- [Someone else removes access while the page is open] → `revalidatePath("/", "layout")` reloads the page, the check fails, and the forbidden page replaces it. Only the user who deletes or leaves the open board is sent home.
- [Two bars] → The board bar matches the app bar's classes and does not repeat its controls.

## Migration Plan

No data migration. Rollback is reverting the route, the sidebar links, the forbidden file, and the config flag. Existing boards are unchanged.
