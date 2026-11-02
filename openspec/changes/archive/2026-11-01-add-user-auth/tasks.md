# Tasks

## 1. Schema & Migration

- [x] 1.1 Add `unique()` to `user.username` in `db/schema.ts`; verify by running `drizzle-kit generate` and confirming the generated SQL migration includes a unique constraint/index on `user.username`
- [x] 1.2 Run `drizzle-kit migrate` against the local dev DB and verify `npm run db:seed` still succeeds (existing `deleted_user`/`admin` usernames are already distinct, so the constraint should apply cleanly)
- [x] 1.3 Update `.cursor/rules/01-domain-model.mdc`'s `user` entity description to note `username` is unique; verify by re-reading the file for the added note

## 2. Session Verification (Data Access Layer)

- [x] 2.1 Add `jose` to `package.json` dependencies; verify `npm install` succeeds and `jose` resolves from `lib/dal.ts`
- [x] 2.2 Add `AUTH_SECRET` env var reading (fail fast with a clear error if unset) in `lib/dal.ts` or a shared config helper; verify the app throws a clear startup/first-use error when `AUTH_SECRET` is missing
- [x] 2.3 Implement session issuance (sign a JWT containing the user id with a 7-day expiration) and session verification (`getCurrentUser()`/`verifySession()`) in `lib/dal.ts`, wrapped in `[ANCHOR:sessionCheck]` with a full CONTRACT (purpose, preconditions, postconditions, invariants, side effects, forbidden changes — including that this check must not be skipped on the assumption `proxy.ts` already verified the session) per `.cursor/rules/02-semantic-code-markup.mdc`; verify with a throwaway manual script (e.g. run via `tsx`) that exercises all four cases: a valid token resolves the user, an expired token returns unauthenticated, a tampered/forged token returns unauthenticated, and a missing token returns unauthenticated
- [x] 2.4 Add structured `ENTRY`/`EXIT`/`DECISION`/`ERROR` logs to the `sessionCheck` anchor per `.cursor/rules/03-ai-logging.mdc` (log `userId` and result only — never the token); verify by inspecting the console output of the manual script from 2.3 to confirm no token or password value is ever logged

## 3. Registration

- [x] 3.1 Implement password strength validation (≥8 characters, ≥1 uppercase letter, ≥1 digit) as a small pure function; verify by running it manually (throwaway `tsx` script or Node REPL) against example inputs for the "Password too short" and "Password missing required character classes" scenarios from `specs/user-auth/spec.md`, confirming each is rejected and a valid password passes
- [x] 3.2 Implement the `register` Server Action: validate username/password, pre-check username uniqueness for a friendly error, call `hasPassword`, insert the user, and treat a DB unique-constraint violation as the authoritative duplicate-rejection path (covering the race condition the pre-check alone can't close); wrap in `[ANCHOR:register]` with a full CONTRACT per `.cursor/rules/02-semantic-code-markup.mdc`; verify manually via the UI from 3.4 for both the "Successful registration" and "Duplicate username rejected" scenarios
- [x] 3.3 Add structured `ENTRY`/`EXIT`/`DECISION`/`ERROR` logs to the `register` anchor per `.cursor/rules/03-ai-logging.mdc` (log `username` and result only — never the password or its hash)
- [x] 3.4 Build the registration page/form under `app/` wired to the `register` Server Action; verify by manually registering a new user and confirming a corresponding row appears in `user` with a hashed (non-plaintext) password

## 4. Login

- [x] 4.1 Implement the `login` Server Action: look up the user by username, call `verifyPassword`, and on success issue a session via the helper from 2.3, setting an `httpOnly` session cookie (`sameSite=lax`, `secure` in production, expiration matching the 7-day session lifetime); wrap in `[ANCHOR:login]` with a full CONTRACT per `.cursor/rules/02-semantic-code-markup.mdc`; verify manually via the UI from 4.3 for "Successful login" and "Invalid credentials rejected", confirming the rejection message is identical whether the username is unknown or the password is wrong
- [x] 4.2 Add structured `ENTRY`/`EXIT`/`DECISION`/`ERROR` logs to the `login` anchor per `.cursor/rules/03-ai-logging.mdc` (log `username` and result only — never the password)
- [x] 4.3 Build the login page/form under `app/` wired to the `login` Server Action; verify by logging in as the seeded `admin` user and confirming the session cookie is set in the response

## 5. Logout

- [x] 5.1 Implement the `logout` Server Action that clears the session cookie; verify with a test/manual check that a request made after logout is treated as unauthenticated (covers "Logout ends the current session")
- [x] 5.2 Add a logout control to the UI wired to the `logout` Server Action; verify by manually logging out and confirming the user is redirected/treated as unauthenticated afterward

## 6. Route Protection

- [x] 6.1 Implement `proxy.ts` (the Next.js 16 file convention that replaced `middleware.ts`) performing the optimistic session-cookie-presence check (no signature verification) and redirecting unauthenticated requests to `/login`, with a `matcher` that excludes `/login`, `/register`, and static assets; verify by requesting a protected path with no cookie and confirming a redirect to `/login`
- [x] 6.2 Verify, via a documented manual check, that a request carrying a present-but-invalid/expired session cookie (e.g. hand-edit the cookie value in the browser, or `curl` with a forged cookie) passes `proxy.ts`'s optimistic check yet is still rejected by the `sessionCheck` DAL function from 2.3 — confirming the two-layer design in `design.md` Decision 3 actually holds end-to-end

## 7. Documentation & Architecture Graph

- [x] 7.1 Create `docs/architecture/project-graph.xml` (it does not exist yet) and add components for the `user-auth` feature (registration, login, logout, session check), a connection recording its dependency on `lib/password.ts`, and dated decisions for: the stateless-JWT session choice, `jose` for Edge/Node-compatible verification, the optimistic-middleware + DAL two-layer check, and the accepted non-revocation tradeoff, per `.cursor/rules/04-semantic-graph.mdc`; verify the file is well-formed XML and contains each of these entries
- [x] 7.2 Document the new `AUTH_SECRET` environment variable (e.g. in a new `.env.example` or wherever `DATABASE_URL` is currently documented), including how to generate a value; verify the variable and generation method are both present in the chosen location

## 8. UI Localization, Client-Side Validation & Username Display (follow-up — user feedback)

- [x] 8.1 Translate all user-facing text in `app/register/page.tsx`, `app/login/page.tsx`, and `app/components/auth-status.tsx` to Russian, including error messages returned from the `register`/`login` Server Actions (`app/actions/auth.ts`) and `lib/password-policy.ts`; verify by rendering both pages and triggering each error path (weak password, duplicate username, invalid credentials) and confirming all visible text is Russian
- [x] 8.2 Add `lib/validation/auth.ts` with `zod` schemas mirroring the password policy (`registerFormSchema`, `loginFormSchema`) for client-side use only; wire `app/register/page.tsx` and `app/login/page.tsx` to validate on submit via `onSubmit` + `event.preventDefault()` before the Server Action runs, displaying field-level errors; keep `lib/password-policy.ts` (no new dependency) as the sole authoritative check inside the `register` Server Action; verify by submitting a weak password in the browser and confirming the request never reaches the server (no corresponding `ENTRY`/`EXIT` log lines for that submission) while the correct Russian error still appears
- [x] 8.3 Add a "repeat password" (`confirmPassword`) field to the registration form; validate client-side via `registerFormSchema`'s `.refine()` (passwords must match) and re-check `password === confirmPassword` server-side in the `register` Server Action as defense-in-depth (update the `register` anchor's CONTRACT to note `confirmPassword` is checked but never persisted — see `design.md` Decision 8); verify by submitting mismatched passwords (rejected, no account created) and matching passwords (account created, session issued)
- [x] 8.4 Add `lib/dal.ts#getCurrentUserProfile()` (looks up `username` by the session's `userId`, memoized via `cache()`) and update `app/components/auth-status.tsx` to display `username` instead of the raw `userId` (see `design.md` Decision 9); verify by logging in and confirming the header shows the username, not a number
- [x] 8.5 Update `specs/user-auth/spec.md` (Password Confirmation on Registration, Authenticated User Display, Russian-Language Authentication UI), `design.md` (Decisions 5, 8, 9 and the new Goal), and `proposal.md` (What Changes / Impact) to reflect this follow-up scope; verify by re-running `openspec validate "add-user-auth" --strict`

## Workflow follow-up

- Archive this change once implementation and review are complete (`openspec archive add-user-auth`).
- Verify the archived result lands in `openspec/specs/user-auth/spec.md`.
