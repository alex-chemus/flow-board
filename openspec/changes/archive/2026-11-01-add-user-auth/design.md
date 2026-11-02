# Design

## Context

See `proposal.md` - Why / What Changes for motivation and scope. Relevant current state:

- `db/schema.ts` defines `user(id, username, password)` with **no unique constraint on `username`**.
- `lib/password.ts` already provides `hasPassword`/`verifyPassword` (argon2) — the only sanctioned hashing path.
- `app/` is still the default `create-next-app` scaffold: no routes, no `proxy.ts`, no server actions exist yet.
- Next.js 16 (this repo's version) has breaking changes versus training data. Confirmed against `node_modules/next/dist/docs` at implementation time: `cookies()` is async; the route-protection file convention is `proxy.ts` (the `middleware.ts` convention was **deprecated and renamed to `proxy.ts`** in Next.js 16 — same capability, new file/export name: `export default function proxy(request)` + `export const config = { matcher: [...] }`); and **Proxy now defaults to the Node.js runtime** (no longer Edge-only).
- `lib/dal.ts` already exists (empty) as the intended home for the Data Access Layer session check.
- No test runner (vitest/jest/etc.) exists in the repo yet — no config, no `*.test.ts` files. Setting one up is out of scope for this change (see Non-Goals); verification uses documented manual/scripted checks instead.

## Goals / Non-Goals

**Goals:**
- A visitor can register, log in, and log out.
- The current user is reliably known to every server-side function that needs it, with real cryptographic verification as the actual security boundary.
- Route-level redirect UX for unauthenticated visitors, without pretending that redirect is itself the security check.
- All auth-facing UI text (register, login, auth status) is in Russian.

**Non-Goals:**
- Brute-force / rate-limiting protection on login (explicitly deferred).
- Email-based identity, password reset, or "remember me" beyond the fixed 7-day session.
- Server-side session revocation (logout-everywhere, forced invalidation on password change).
- Any role/permission model beyond the existing `board`/`board_x_user` ownership-or-membership check.
- Introducing a project-wide automated test runner (vitest/jest/etc.); this change verifies behavior with documented manual/scripted checks instead, since no test harness exists in the repo yet.

## Decisions

### 1. Stateless JWT session instead of a `session` table
Chosen over a DB-backed session table to avoid a new table/migration and a DB round-trip per request. Alternative considered: `session` table with revocable rows — rejected for this iteration because the team explicitly accepted the non-revocation tradeoff (see Decision 4) in exchange for simplicity; this should be revisited if "logout everywhere" or forced revocation becomes a requirement.

### 2. `jose` for signing/verification, used only in the DAL
Alternative considered: `jsonwebtoken` — rejected because it depends on Node's `crypto` module. This matters less than originally assumed: Next.js 16's `proxy.ts` (see Decision 3) now defaults to the **Node.js runtime**, not Edge, so an Edge-only constraint isn't the deciding factor here. `jose` is kept anyway because it's built on Web Crypto (works in Node and Edge alike, so the same verification code stays portable if a future route ever does need Edge), and it's the session library Next.js's own authentication guide recommends. Verification happens only in `lib/dal.ts` — see Decision 3 — so `proxy.ts` does not need `jose` or any crypto at all.

### 3. Two-layer check: optimistic proxy (formerly "middleware") + authoritative DAL
- `proxy.ts` — the Next.js 16 file convention that replaced `middleware.ts` (same capability, renamed; see `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`) — only checks for the **presence** of the session cookie (no signature verification) and redirects to `/login` if absent. Even though Proxy now runs in the Node.js runtime by default, Next.js's own authentication guide still recommends keeping this check cheap (cookie presence only, no DB/crypto work) because Proxy runs on *every* request, including prefetched ones. This is UX, not a security boundary.
- `lib/dal.ts` exposes a `getCurrentUser()` (or `verifySession()`) function that performs the actual `jose` verification (signature + expiration) and is called by every Server Action/page/route that touches user- or board-scoped data. This is the real security boundary, so that a forged or expired cookie that slips past the optimistic proxy check is still rejected before any data access.
- Alternative considered: do all verification in `proxy.ts` — rejected because it duplicates verification logic in two places and goes against the Next.js-recommended separation between routing-level UX (Proxy) and data-access-level security (DAL) — see "Authorization" in the authentication guide above.
- **Anchors**: `sessionCheck` (in `lib/dal.ts`, wrapping the `jose` verify call) per `.cursor/rules/02-semantic-code-markup.mdc`. Its `FORBIDDEN_CHANGES` must state that the DAL check may not be removed or skipped on the assumption that `proxy.ts` already verified the session, since Proxy intentionally does not.

### 4. Accepted non-revocation tradeoff
Logging out or changing a password does not invalidate JWTs already issued elsewhere (see spec: "Logout does not revoke other copies of the session"). This was discussed and explicitly accepted rather than assumed. Mitigation available later without changing this design's shape: shorten the token lifetime, or add a minimal server-side deny-list keyed by a token id (`jti`) if a real incident makes this necessary.

### 5. Password policy: dependency-free on the server, `zod`-mirrored on the client
**(Revised after initial implementation — user feedback.)** Originally this policy (≥8 chars, 1 uppercase, 1 digit) was enforced only server-side with plain string/regex logic in the `register` Server Action, and adding `zod` was explicitly declined to avoid a dependency for a single small validation surface. The user later asked for immediate client-side feedback instead of waiting for a server round trip, and added `zod` as a dependency. Resolution: the Server Action (`lib/password-policy.ts`) remains the **authoritative, dependency-free** check — it is the actual security/data-integrity boundary and Server Actions must be treated as untrusted public entry points regardless of what the client validated (see Next.js's own Server Actions security guidance). `lib/validation/auth.ts` adds a `zod`-based schema that mirrors the same three rules purely for client-side UX in `app/register/page.tsx` (and a lighter non-empty-only schema for `app/login/page.tsx`). The two implementations are intentionally independent and must be kept in sync by hand if the policy changes — this is an accepted maintenance cost for the UX improvement.

### 6. `username` uniqueness enforced at the database level
Add `unique()` to `user.username` in `db/schema.ts` rather than relying solely on a pre-insert `SELECT` check in the Server Action, which is subject to a race condition between two concurrent registrations. The Server Action should still do a friendly pre-check for UX, but must treat the DB unique-constraint violation as the authoritative rejection path.

### 7. Server Actions, not Route Handlers, for register/login/logout
Chosen for idiomatic App Router form handling (progressive enhancement, no separate REST surface to maintain for a 3-action auth flow). Anchors: `register` and `login` per `.cursor/rules/02-semantic-code-markup.mdc`, each wrapping their `lib/password.ts` call per the same rule.

### 8. `confirmPassword` is a UX field only, re-checked server-side but never persisted
**(Added after initial implementation — user feedback.)** The registration form gained a "repeat password" field, validated client-side via the `zod` schema's `.refine()` (Decision 5) so a mismatch is caught before submission. The `register` Server Action independently re-checks `password === confirmPassword` as defense-in-depth (client validation is bypassable — see Next.js's Server Actions security guidance, already cited in Decision 7's context), but only `password` is ever hashed and stored; `confirmPassword` never reaches `lib/password.ts` or the database. Alternative considered: skip the server-side re-check since a mismatch can't make the resulting account's password "wrong" in any security sense (whichever value is in `password` is what gets hashed) — kept the check anyway because it is cheap and closes the gap for a non-JS or tampered request silently registering a password the user didn't intend to confirm.

### 9. Username is resolved via a DB lookup for display, not embedded in the session JWT
**(Added after initial implementation — user feedback.)** The auth-status UI (`app/components/auth-status.tsx`) needs to show the logged-in user's `username`, not their numeric `userId`. The session JWT intentionally carries only `userId` (Decision 1's minimal-payload principle, matching Next.js's own guidance to keep session payloads to the minimum unique identifier). Rather than widen the token to include `username` — which would mean a username change (not currently a feature, but a future one) silently goes stale in any already-issued token until it expires — `lib/dal.ts#getCurrentUserProfile()` looks up `username` from the `user` table by `userId` on each request, memoized per-request via React's `cache()`. This is a plain by-primary-key lookup of the caller's own row, not a board-scoped read, so `07-security-access-control.mdc`'s `boardAccessCheck` requirement does not apply to it.

## Risks / Trade-offs

- **[Risk]** A compromised or copied session cookie remains valid for up to 7 days with no way to revoke it early. → **Mitigation**: explicitly accepted (Decision 4); documented in the spec and in `docs/architecture/project-graph.xml` as a dated decision so it isn't silently rediscovered as a "bug" later.
- **[Risk]** `AUTH_SECRET` leaking (e.g. committed, logged) would let an attacker mint arbitrary sessions. → **Mitigation**: never log the secret or any session token (per `.cursor/rules/03-ai-logging.mdc`); document it as a required, secret-managed env var alongside `DATABASE_URL`.
- **[Risk]** Someone later "simplifies" by deleting the DAL `sessionCheck` call from a data-access path, trusting the proxy's optimistic check instead. → **Mitigation**: anchor contract (`FORBIDDEN_CHANGES`) makes this explicit; code review/self-healing catalog should flag it if it recurs.
- **[Trade-off]** Adding the `username` unique constraint is a breaking schema change; if any existing seeded/test data already has duplicate usernames, the migration will fail. → **Mitigation**: verify current data (only `deleted_user`/`admin` are seeded today, per `db/seed.ts`) before generating the migration; this is a near-empty dataset in practice.

## Migration Plan

1. Add `unique()` to `user.username` in `db/schema.ts`; run `drizzle-kit generate` then `drizzle-kit migrate`.
2. Add `AUTH_SECRET` to the environment (local `.env` and any deployment config) before deploying code that depends on it.
3. Ship `lib/dal.ts` (session verification), the register/login/logout Server Actions, and their forms.
4. Ship `proxy.ts` last, once the DAL check and auth pages exist, so there is somewhere valid for it to redirect to and something real enforcing access underneath it.
5. No data backfill needed (no existing sessions to migrate, since none exist today).

## Open Questions

None — all decisions materially affecting scope, behavior, or task breakdown were resolved during exploration (session strategy, identity field, route protection approach, revocation tradeoff, token lifetime, password policy, validation approach, and action mechanism).
