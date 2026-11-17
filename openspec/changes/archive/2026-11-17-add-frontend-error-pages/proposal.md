# Proposal

## Why

A thrown render error and an unknown URL currently fall through to Next.js's default screen, and a thrown server action can leave the form with no message. Expected refusals such as «Нет доступа» already stay on the form; this change covers the failures that do not.

## What Changes

- Show a Russian client error page when a route segment fails to render, with «Повторить» and «На главную», and without the error message text.
- Show a separate Russian server 404 page for unknown URLs and `notFound()`, with «На главную» and no retry.
- Keep the header when a nested page or the authenticated layout fails. Replace the whole document only when the root layout fails, still applying the saved color theme.
- Keep an authenticated page failure inside the sidebar. A failure while loading the sidebar replaces the sidebar and keeps the header.
- When a server action throws, keep the user on the current form or dialog and show «Не удалось выполнить действие. Попробуйте ещё раз.» in the same place that action already shows a refusal. A refusal that is not tied to one field is an alert. A message tied to one field stays under that field.
- Field validation messages stay under the field.
- An unauthenticated visit still redirects to login. A successful login or registration still redirects home.

## Capabilities

### New Capabilities

- `render-error-page`: Russian fallback when a route segment fails to render, including which shell stays visible and that the page can be retried.
- `not-found-page`: Separate server-rendered page for an unknown URL, with no retry.
- `action-error-alert`: Where a thrown server action is shown, and which of those messages are an alert, without leaving the form or replacing a returned refusal.

### Modified Capabilities

## Impact

- New client boundaries at `app/error.tsx`, `app/(app)/error.tsx`, and `app/global-error.tsx`, plus a shared error page component.
- New server page `app/not-found.tsx`. It does not render the error page component.
- Login, registration, and the board sidebar dialogs catch a thrown action and render an alert. Server action contracts stay the same.
- `docs/architecture/project-graph.xml` records the error page, the 404 page, and this split.
- No schema, session, or access-control change. No new dependency beyond the shadcn alert component, which uses packages already in the app.
