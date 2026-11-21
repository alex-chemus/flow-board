# Design

## Context

See proposal.md for why. Playwright is installed, and `e2e/example.spec.ts` visits playwright.dev. `playwright.config.ts` has no `baseURL` and no `webServer`. The app has no `data-testid` attributes.

The app is Next.js 16 with route protection in `proxy.ts` (cookie presence only) and real session checks in `lib/dal.ts` (`requireUser` redirects to `/login`). The session cookie is `session`, httpOnly, `sameSite: lax`, and `secure` when `NODE_ENV` is `production`. `next start` sets that. Postgres comes from `docker-compose.yml` as database `flow-board`. `db/seed.ts` inserts `deleted_user` (id 0) and `admin` / `admin`. Login does not enforce the registration password policy, so `admin` can sign in. Username length is 20. Client password messages have no trailing period; server messages from `lib/password-policy.ts` do.

The not-found and board-page deltas in this change describe the current proxy behavior. They are not a request to change `proxy.ts`.

## Goals / Non-Goals

**Goals:**

- One Chromium Playwright project that builds and starts the app on port 3100 against database `flow_board_e2e`.
- Tests locate elements only with `getByTestId`. The components that render those elements gain stable kebab-case `data-testid` values.
- Cover the current auth, board, sharing, theme, forbidden, and not-found journeys, including re-adding a removed member and the highlight of the open board.
- Keep `deleted_user` and `admin` as the only shared users. Everything else a test creates is unique to that test.

**Non-Goals:**

- A fault route that throws during render or inside a server action.
- Asserting the first painted frame of the theme, or that an OS theme change updates the page without reload.
- Firefox, WebKit, mobile projects, and CI.
- Posting server actions directly to bypass hidden buttons.
- Waiting seven real days for session expiry. A minted expired or tampered cookie is enough.
- Changing session, password, or board-access behavior. No new or edited semantic anchors.

## Decisions

### 1. Production server on port 3100, Chromium only

`webServer` runs `next build && next start` on port 3100 with `DATABASE_URL` pointing at `flow_board_e2e` and the same `AUTH_SECRET` the tests use to sign cookies. The build sees that URL too, because pages read the database. `reuseExistingServer` stays false so a server someone started by hand cannot be picked up with the wrong database. `baseURL` is `http://localhost:3100`.

`next start` makes the session cookie `secure`. Chromium sends that cookie to localhost. Firefox and WebKit stay commented out; they are the first place a Secure-cookie mismatch would show up, and they triple the runtime.

Alternative: `next dev` on port 3000. That attaches to a developer's already-running app and to database `flow-board`, and the cookie is not `secure`. Rejected.

### 2. Separate database, shared `admin`, no per-test wipe

`globalSetup` requires the compose Postgres to be up. It creates `flow_board_e2e` if needed, runs migrations, and seeds `deleted_user` and `admin` / `admin` the same way as `db/seed.ts`. It then deletes boards, memberships, and the other domain rows, and deletes users other than `deleted_user` and `admin`. It does not truncate again between tests. Workers stay parallel.

`admin` is the signed-in user for every scenario that does not check password strength. Board and access tests mint that session with `encryptSession` and set the `session` cookie (`secure: true`, `httpOnly`, `sameSite: lax`, `path: /`). The successful login of `admin` / `admin` is still one UI test. Registration and password-policy tests use a new username. The empty «Мои доски» case uses a fresh user with no boards, because parallel tests create boards for `admin`.

A second person (member, stranger, different letter case) is a unique user inserted with one argon2 hash computed once per run. A password that meets the policy, such as `Testpass1`, is used only when that user is created through the form. Usernames stay within 20 characters. Two people in one test are two browser contexts.

Order and presence assertions look for the title that test created, not for "the first row in the whole list".

Alternative: a transaction rolled back per test. The Next server is another process, so the test's transaction cannot wrap the app's writes. Rejected.

### 3. `data-testid` is the only locator

Tests use `page.getByTestId`. Role, label, and visible text are not locators. Russian copy is asserted on the node that was found.

Ids name the element, not its current label. Repeated board rows share `owned-board` or `shared-board`; the test narrows with `filter({ hasText: title })`. The open row also has `current-board`. Fields that would otherwise collide get distinct ids, including `create-board-username` and `share-username`.

The ids go on the login and register pages, auth status, theme select, sidebar, board sections, create dialog, owned and shared rows, warning dialog, home page, board page, forbidden page, not-found page, and the action alert.

### 4. Specs follow the code when they disagree

`proxy.ts` sends every non-public path without a cookie to `/login`, including an unknown path. This change updates the not-found and board-page requirements to that behavior and does not change the proxy. If a later test disagrees with another spec, the spec is updated to the code in the same change. Product behavior is not bent to match a stale sentence.

### 5. Anchors and the architecture graph

No anchor is added or updated. `sessionCheck`, `register`, `login`, `logout`, `boardAccessCheck`, and the board-action anchors keep their current contracts. Tests may call `encryptSession`; they do not change how a session is verified.

`docs/architecture/project-graph.xml` records one decision: browser tests run against `flow_board_e2e`, not the development database. No new table, route, or runtime integration.

## Risks / Trade-offs

- [Shared `admin` plus parallel workers makes "the list is empty" and "this board is first overall" flaky] → Assert titles created in that test. Only the empty «Мои доски» case uses a user who has no boards.
- [`next build` on every run is slow, and a build without `DATABASE_URL` can fail] → The webServer command exports the test URL and `AUTH_SECRET` for both build and start.
- [Secure cookies fail in a browser that does not treat localhost as a secure context] → Chromium only.
- [Argon2 makes a register-per-test setup slow] → Hash once; UI registration is only the registration specs.
- [Cleanup that deletes `deleted_user` or `admin` breaks later tests and the sentinel] → The delete list excludes those two usernames, and `deleted_user` stays at id 0.
- [Client and server password sentences differ by a trailing period] → UI tests assert the client sentence. Server policy stays covered by `validatePasswordStrength`, not by the form.

## Migration Plan

No production migration. The suite assumes `docker compose` Postgres is already running and creates `flow_board_e2e` beside `flow-board`. Rolling back is reverting the Playwright config, the tests, the `data-testid` attributes, and the spec deltas. The development database is untouched.

## Open Questions

None. The deferred items in Non-Goals stay deferred; they do not change this approach.
