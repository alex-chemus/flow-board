# Design

## Context

See proposal.md for why. There is no `error.tsx`, `global-error.tsx`, or `not-found.tsx`. Expected refusals already return `{ error: string }` and render as red text under a field or in a dialog. Login and registration use `useActionState`. Board mutations are awaited from client handlers, several inside `startTransition(async () => ...)`, with no `try/catch`. `requireUser()` and successful auth call `redirect()`.

Next.js 16.3.6 gives an `error.tsx` boundary `error` and `retry`. That boundary catches children of its segment, not the layout of the same segment. `global-error.tsx` replaces the root layout and must render `html` and `body`. The app has one root layout, so `app/not-found.tsx` is enough for an unknown URL and stays inside that layout. `global-not-found` is experimental and would drop the header.

No semantic anchor is added or updated. The catch lives in the client callers. `register`, `login`, and the board actions in `app/actions/boards.ts` keep their current CONTRACT text. This change adds no board-scoped read or write, so `boardAccessCheck` is unchanged.

`docs/architecture/project-graph.xml` is updated in this same change with the new UI components and the decision below.

## Goals / Non-Goals

**Goals:**

- Map each render failure to the boundary that preserves the shell the specs require.
- Keep the 404 page a server component that does not import the client error page.
- Catch a thrown action at the existing call site and reuse that call site's refusal slot.

**Non-Goals:**

- A `forbidden` page. «Нет доступа» stays a returned string.
- Changing the Russian text of a returned refusal.
- Turning a field validation message into an alert.
- Logging the failure through `lib/log.ts`. The client boundary uses `console.error` only.

## Decisions

### 1. Three client boundaries, one ErrorPage

`components/error-page.tsx` is a client component used only by the render-error boundaries. It shows the Russian copy, `digest` as «Код: …» when present, and never `error.message`. «Повторить» calls `retry`. «На главную» links to `/`.

| Boundary | Catches | Shell |
|---|---|---|
| `app/(app)/error.tsx` | Authenticated page content | Header and sidebar stay |
| `app/error.tsx` | `(app)` layout, login, registration | Header stays, sidebar does not |
| `app/global-error.tsx` | Root layout | Whole document |

`global-error.tsx` imports `app/globals.css`, repeats the theme script from `app/layout.tsx`, and applies the same font classes, so a saved theme is on the first paint. Each boundary is a client component and `console.error`s the error in `useEffect`.

Alternative: only `app/(app)/error.tsx` plus `global-error.tsx`. A failure in `listVisibleBoards` or on the login page would then replace the document, including the header. Rejected because the specs keep the header in those cases.

### 2. The 404 page is separate

`app/not-found.tsx` is a server component with its own markup: «Страница не найдена», «Такой страницы нет.», and a link «На главную». It does not import `components/error-page.tsx` and has no retry. Unknown URLs and `notFound()` both land here, under the root header.

Alternative: a `kind` prop on ErrorPage. Rejected because the 404 page has no `retry`, runs on the server, and was required to stay separate.

### 3. Alert for action-level refusals, text under a field

Add `components/ui/alert.tsx` in the same style as `components/ui/button.tsx` (`cn` from `"cn"`, `variant="destructive"`, a `CircleAlert` icon). A small `ActionAlert` renders one message.

Use it where the refusal is not tied to one field:

- `app/login/page.tsx` and `app/register/page.tsx` for `state.error`
- `components/board-sidebar/warning-dialog.tsx` for delete and leave
- `components/board-sidebar/create-board-dialog.tsx` for `createError`
- `components/board-sidebar/owned-board-row.tsx` for a refused member removal

Username and rename refusals, and validation while typing, stay as text under that field.

### 4. Catch throws in the client caller

A client helper, `lib/action-error.ts`, exports the sentence «Не удалось выполнить действие. Попробуйте ещё раз.» and a check that rethrows when `error.digest` starts with `NEXT_REDIRECT` or `NEXT_HTTP_ERROR_FALLBACK`. Every other throw sets that sentence in the slot from Decision 3, or under the field for rename, share, and username lookup.

Call sites: `createBoard`, `lookupShareUsername`, `renameBoard`, `shareBoard`, `deleteBoard`, `revokeBoardShare`, `leaveBoard`, and a client wrapper passed to `useActionState` on login and registration. The server actions themselves are not wrapped, so their redirects and contracts stay intact.

Alternative: let the throw reach `error.tsx`. Rejected because a failed create or delete would replace the sidebar or the page and drop the draft.

## Risks / Trade-offs

- [A client `try/catch` swallows `redirect()`] → Rethrow a digest that starts with `NEXT_REDIRECT` or `NEXT_HTTP_ERROR_FALLBACK` before setting the generic sentence. Successful login and a signed-out `requireUser()` must still navigate.
- [`global-error` forgets the theme script] → Copy the script and the font classes from the root layout, and check a saved dark theme on first paint.
- [An async `startTransition` callback rejects outside the handler] → The `try/catch` is inside the callback, around the `await`.
- [The support code is absent for a client render error] → The page still shows the Russian copy and «Повторить». The code line is only rendered when `digest` is present.

## Migration Plan

UI only. No data migration. Removing the new files and the client catches returns the previous default screens and red text.

## Open Questions

None.
