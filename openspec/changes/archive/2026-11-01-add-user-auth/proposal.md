# Proposal

## Why

Flow Board has a `user` table and password hashing (`lib/password.ts`), but no way for a person to actually create an account or sign in — there is no registration, no login, no session mechanism, and no route protection. Every other planned capability (boards, sharing, tasks, comments) depends on knowing who the current user is, so this is the first user-facing capability the project needs.

## What Changes

- Add user registration: a `username`/`password` form backed by a Server Action that validates input, hashes the password with the existing `lib/password.ts` helper, and creates a `user` row.
  - Enforce password strength: minimum 8 characters, at least one uppercase letter and one digit. Validated manually (no new validation library).
  - **BREAKING (schema)**: add a `unique` constraint on `user.username` (currently unconstrained) so registration can reliably reject duplicate usernames. Requires a new Drizzle migration.
- Add login: a Server Action that verifies credentials via `verifyPassword`, then issues a session as a signed, stateless JWT stored in an `httpOnly` cookie (no new `session` table).
  - Fixed 7-day token lifetime, no sliding/refresh renewal.
  - Logging out, or changing a password, does **not** revoke JWTs already issued — accepted tradeoff of the stateless design; no server-side revocation list in scope.
- Add logout: a Server Action that clears the session cookie (no server-side token invalidation, per above).
- Add a Data Access Layer (DAL) session check (`lib/dal.ts`) that cryptographically verifies the JWT (via `jose`) and resolves the current user. This is the actual security boundary and must be called by every server-side function that reads or writes data on behalf of a user.
- Add `proxy.ts` (the Next.js 16 file convention that replaced `middleware.ts`) performing an **optimistic check only** (cookie presence, not signature) to redirect unauthenticated requests away from protected routes for UX; it is explicitly not a substitute for the DAL check.
- Add `jose` as a new runtime dependency for JWT signing/verification.
- Add a new required environment variable (`AUTH_SECRET`) used to sign/verify session JWTs.
- **(Added after initial implementation — user feedback):** Registration, login, and the authentication status UI are presented in Russian.
- **(Added after initial implementation — user feedback):** Add `zod` as a new dependency for client-side form validation in the registration and login pages, mirroring (but not replacing) the server-side password policy — the Server Action remains the authoritative check.
- **(Added after initial implementation — user feedback):** Registration gains a "repeat password" field; the registration Server Action rejects a mismatched confirmation (checked both client-side via `zod` and server-side as defense-in-depth).
- **(Added after initial implementation — user feedback):** The authentication status UI displays the signed-in user's `username` (resolved via a DB lookup) instead of their internal numeric user id.

## Capabilities

### New Capabilities
- `user-auth`: registration, login, logout, session issuance/verification, and route-level access gating for authenticated users.

### Modified Capabilities
- None. (No existing capability specs exist yet in `openspec/specs/` — this is a greenfield capability on top of the existing `user` table.)

## Impact

- **Schema**: `db/schema.ts` — add `unique()` to `user.username`; new Drizzle migration via `drizzle-kit generate`.
- **New code**: `lib/dal.ts` (session verification / `getCurrentUser`), session issuance helper (JWT sign/verify via `jose`), `proxy.ts`, Server Actions for register/login/logout, and their UI forms under `app/`.
- **New dependency**: `jose`; `zod` (client-side form validation only — see Decision 5 in `design.md`).
- **New code (follow-up)**: `lib/validation/auth.ts` (zod schemas), `lib/dal.ts#getCurrentUserProfile` (username lookup for display).
- **New env var**: `AUTH_SECRET` (document alongside `DATABASE_URL`).
- **Semantic markup**: new anchors for `register`, `login`, and `sessionCheck`/`getCurrentUser` per `.cursor/rules/02-semantic-code-markup.mdc`, each with structured logging per `.cursor/rules/03-ai-logging.mdc` (never logging passwords or tokens).
- **Docs**: `docs/architecture/project-graph.xml` must be created/updated to record the new `user-auth` component, its dependency on `lib/password.ts`, the new `AUTH_SECRET`/JWT decision, and the stateless-session tradeoff as a dated decision.
- Out of scope for this change: brute-force/rate-limiting protection on login, email-based identity, and any role/permission model beyond existing board/`board_x_user` sharing.
