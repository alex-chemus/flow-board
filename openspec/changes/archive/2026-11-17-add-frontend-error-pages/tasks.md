# Tasks

## 1. Action alert

- [x] 1.1 Add `components/ui/alert.tsx` in the style of `components/ui/button.tsx`: `cn` from `"cn"`, `Alert`, `AlertTitle`, `AlertDescription`, and `variant="destructive"`. Add `ActionAlert` that renders one message with a `CircleAlert` icon. Verify by reading the file: the destructive variant is available, and the import matches `button.tsx`.

## 2. Render-error page

- [x] 2.1 Add client `components/error-page.tsx` with «Не получилось загрузить страницу», «Попробуйте ещё раз. Если ошибка повторится, обновите страницу.», «Повторить», and «На главную». Show «Код: …» only when a digest is passed. Do not render `error.message`. Verify by reading the component: both buttons are present, and the message string is not rendered.
- [x] 2.2 Add client `app/(app)/error.tsx`, `app/error.tsx`, and `app/global-error.tsx`. Each calls `console.error` in `useEffect` and passes `retry` to the error page. `app/(app)/error.tsx` renders inside the sidebar layout. `app/error.tsx` renders under the root header. `app/global-error.tsx` renders its own `html` and `body`, imports `app/globals.css`, and repeats the theme script and font classes from `app/layout.tsx`. Verify by reading the three files against `app/layout.tsx`: the theme script matches, and only `global-error.tsx` includes `html` and `body`.

## 3. Not-found page

- [x] 3.1 Add server `app/not-found.tsx` with its own markup: «Страница не найдена», «Такой страницы нет.», and «На главную». Do not import `components/error-page.tsx`. Do not add «Повторить» or `global-not-found.tsx`. Verify by reading the file: it has no `"use client"`, no error-page import, and no retry control.

## 4. Thrown actions

- [x] 4.1 Add `lib/action-error.ts` with the sentence «Не удалось выполнить действие. Попробуйте ещё раз.» and a helper that rethrows when `digest` starts with `NEXT_REDIRECT` or `NEXT_HTTP_ERROR_FALLBACK`. Verify by reading the helper: both prefixes rethrow, and any other error does not.
- [x] 4.2 Catch throws at the client call sites and show the sentence in the existing refusal slot. Use `ActionAlert` for login, registration, create, delete, leave, and member removal. Keep username, rename, and typing-validation messages as text under the field, including a throw from `shareBoard`, `renameBoard`, or `lookupShareUsername`. Wrap `login` and `register` in a client function for `useActionState`; do not wrap the server actions. Call sites: `app/login/page.tsx`, `app/register/page.tsx`, `components/board-sidebar/create-board-dialog.tsx`, `components/board-sidebar/owned-board-row.tsx`, `components/board-sidebar/shared-board-row.tsx`, and `components/board-sidebar/warning-dialog.tsx`. Verify by reading each call site: every `await` of those actions is inside `try/catch`, a navigation digest is rethrown, and a field message is not an `ActionAlert`.
- [x] 4.3 Leave server contracts untouched. Do not add or edit a semantic anchor or CONTRACT in `app/actions/auth.ts` or `app/actions/boards.ts`. Do not add a board-scoped read or write, and do not change `boardAccessCheck`. Verify by reading those anchors: their CONTRACT text matches the current files, and `boardAccessCheck` has no new caller from this change.

## 5. Architecture graph

- [x] 5.1 Update `docs/architecture/project-graph.xml` in this change with components for the render-error page, the not-found page, and the action-error helper, plus a decision that a render failure uses the client boundaries, a 404 is a separate server page without retry, and a thrown action stays in its refusal slot. Verify by reading the XML: those components and that decision are present.

## 6. Integration

- [x] 6.1 In the browser, open an unknown path and confirm the header, «Страница не найдена», «На главную», and the absence of «Повторить». Temporarily throw while rendering authenticated page content, confirm the header and sidebar stay and «Повторить» is shown, then remove that throw and confirm the diff no longer contains it. Submit a refused login or a refused board action and confirm the form or dialog stays open with an alert. Confirm a field validation message stays under the field.
