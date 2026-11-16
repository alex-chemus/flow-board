# Design

## Context

See proposal.md for why. Behavior is in `specs/board-access/spec.md`.

The owned-board menu is `components/board-sidebar/owned-board-row.tsx`: «Удалить», then «Управление доступом». The title is a button whose click handler is the empty `onTitleClick` in `components/board-sidebar/board-title.ts`. `boardLabel` renders a null or blank title as «Без названия». Shared rows live in `components/board-sidebar/shared-board-row.tsx` and only offer «Покинуть доску».

`createBoard` in `app/actions/boards.ts` already trims a title and stores null when the trimmed value is empty. `deleteBoard` and `shareBoard` call `boardAccessCheck`, then `readAuthor`, and return «Нет доступа» when the caller is not the author. Success calls `revalidatePath("/", "layout")`. `board.title` is a nullable `varchar` with no length limit. `docs/architecture/project-graph.xml` already has `boardActions` writing `boardTable`.

## Goals / Non-Goals

**Goals:**

- «Переименовать» edits the title on the owned row, and `renameBoard` is the only write.
- Empty and whitespace-only titles use the same null storage as `createBoard`.
- The author check matches delete and share. `boardAccessCheck` stays the membership-or-author gate and is not widened.

**Non-Goals:**

- A title length limit, unique titles, or a rename dialog.
- Changing `onTitleClick`, shared-board actions, or the order of boards.

## Decisions

### 1. Inline field on the owned row

`components/board-sidebar/index.tsx` keeps one `renamingBoardId: number | null`. `OwnedBoardRow` receives whether it is the row being renamed, and it keeps only the draft string. «Переименовать» sets that id to this board and sets the draft to `board.title ?? ""`. Choosing it for another board replaces the id, so the first row's form unmounts and that row shows its stored title again. That switch does not call `renameBoard`. The title button unmounts on the active row; a form takes its place: one text input, then a cancel button, then a confirm button. The cancel button uses the lucide X icon, `type="button"`, and `aria-label="Отмена"`. The confirm button uses the lucide check icon, `type="submit"`, and `aria-label="Подтвердить"`. The cancel button is to the left of the confirm button. The «⋯» trigger stays.

Enter submits because the input is inside that form. The cancel button and Escape set `renamingBoardId` to null without calling the server. Escape calls `preventDefault`. The input is focused when this row becomes the renaming board, after the menu closes.

The draft is not prefilled with «Без названия». That string is only the display of a null title. While the request is in flight, the input, the cancel button, and the checkmark are disabled. A returned `error` renders under the field and this board stays the renaming board. Success sets `renamingBoardId` to null. `revalidatePath` has already run, so the next render shows `boardLabel` of the saved title.

Alternative considered: a renaming flag inside each `OwnedBoardRow`. Rejected. Each row would not know that another row is open, so two forms could show at once.

Alternative considered: a dialog, as with delete. Rejected. The requested control replaces the title on the row.

### 2. `renameBoard`

New anchored block in `app/actions/boards.ts`. `boardAccessCheck`'s CONTRACT is not changed.

`renameBoard`:

- PURPOSE: Let the author replace one board's title.
- PRECONDITIONS: Caller is authenticated. The title is untrusted.
- POSTCONDITIONS: Calls `boardAccessCheck`. When the caller is `board.author`, trims the title, stores null when the result is empty, otherwise stores the trimmed text, and calls `revalidatePath("/", "layout")`. Otherwise returns «Нет доступа» and writes nothing. Updates no column other than `board.title`.
- INVARIANTS: A non-author cannot change the title. Memberships, columns, tasks, tags, and comments are not written.
- SIDE_EFFECTS: Updates `board.title` on one row, or no writes.
- FORBIDDEN_CHANGES: Do not treat a `board_x_user` row as permission to rename. Do not weaken `boardAccessCheck`.

The update's `where` includes both `board.id` and `board.author = userId`, same as `deleteBoard`. Logs use `userId`, `boardId`, `reason`, and whether the stored title is null. Do not log the title text, passwords, or session tokens. Log ENTRY, DECISION, EXIT, and ERROR through `lib/log.ts`.

Alternative considered: store the literal «Без названия» for an empty field. Rejected. Creation and `boardLabel` already treat null as that label, so a stored literal would be a different title that looks the same.

### 3. Architecture graph in the same change

Update `docs/architecture/project-graph.xml` in this change. No new component: the action stays in `boardActions`, which already writes `boardTable`. Add decision `d-board-rename-1`, dated 2026-11-16: only the author may rename, and a title that is empty after trimming is stored as null, the same rule as creation.

## Risks / Trade-offs

- [A member calls `renameBoard` directly] → `boardAccessCheck`, then the author comparison, then `author` in the update predicate. The title is unchanged and the action returns «Нет доступа».
- [The menu closes and focus lands on the document] → Focus the input when renaming becomes true, not inside the menu item click.
- [The author confirms a title the server rejects] → Keep the field and show the returned error. The cross and Escape still discard the draft.
- [The cancel control sits inside the submit form] → The cross is `type="button"`, so a click does not submit. Enter and the checkmark remain the only ways to save.

## Migration Plan

No schema change and no data backfill. Existing null titles already render as «Без названия». Rollback is removing the menu item and the action; stored titles need no rewrite.
