# Proposal

## Why

The current product behavior has no automated browser check. A Playwright scaffold exists, but it visits playwright.dev and never starts the app, so a regression in login, boards, sharing, theme, or error pages can ship unnoticed.

## What Changes

- Run Playwright against the Flow Board app and a dedicated test database, covering the current signed-in and signed-out journeys.
- Add stable `data-testid` attributes on the elements those tests locate, and locate elements only through those ids.
- Use the seeded `admin` / `admin` account wherever the scenario does not check password strength. Registration and password-policy cases create their own users.
- Align the not-found and board-page specs with the code: a signed-out visitor who opens an unknown path is redirected to login. The not-found page is what a signed-in user sees.
- Leave product behavior otherwise unchanged. Do not add a fault route for render crashes or thrown actions, do not assert the first painted frame of the theme, and do not add Firefox, WebKit, or CI in this change.

## Capabilities

### New Capabilities

None. The tests exercise behavior the existing specs already describe. End-to-end coverage is not a new product capability.

### Modified Capabilities

- `not-found-page`: An unknown path shows «Страница не найдена» only to a signed-in user. A signed-out visitor is redirected to login and does not see that page.
- `board-page`: An unknown path is still not the forbidden board page. A signed-out visitor on an unknown path is sent to login, not to the not-found page.

## Impact

- `playwright.config.ts`, `package.json`, and `e2e/` replace the scaffold with app tests. Postgres from `docker-compose.yml` must already be running; the suite uses a separate database and does not start Docker.
- `data-testid` is added on the login and register pages, the header auth status, the theme select, the board sidebar and its dialogs, the home and board pages, the forbidden page, the not-found page, and the action alert.
- `openspec/specs/not-found-page/spec.md` and `openspec/specs/board-page/spec.md` are updated to the behavior above. `proxy.ts` is not changed.
- `docs/architecture/project-graph.xml` records the decision to run browser tests against a separate database.
- No schema, session, password, or board-access logic change. No new runtime dependency beyond the Playwright package already in devDependencies.
