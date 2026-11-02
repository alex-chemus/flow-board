import "server-only";

import { cache } from "react";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { user } from "@/db/schema";
import { encryptSession, verifySessionToken } from "@/lib/session";

const SESSION_COOKIE_NAME = "session";
// Fixed 7-day session lifetime, no sliding/refresh renewal (see design.md Decision 1
// and specs/user-auth/spec.md "Session Expiration").
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

type SessionPayload = {
  userId: number;
};

/**
 * Issues a new session for the given user and sets it as an httpOnly cookie on the
 * current response. Must be called from a Server Action or Route Handler (cookies()
 * cannot be mutated during Server Component rendering).
 */
export async function createSession(userId: number): Promise<void> {
  const session = await encryptSession({ userId });
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
    sameSite: "lax",
    path: "/",
  });
}

/**
 * Clears the session cookie for the current browser. Per the accepted design tradeoff
 * (design.md Decision 4), this does NOT invalidate the JWT itself — any other copy of
 * the same token (e.g. on another device) remains valid until it naturally expires.
 */
export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Resolves the currently authenticated user (if any) for the current request.
 * Delegates the actual cryptographic verification and logging to the `sessionCheck`
 * anchor (lib/session.ts#verifySessionToken) — see that anchor's CONTRACT for the
 * full behavior guarantee, including why this must not be skipped on the assumption
 * that proxy.ts already verified the session.
 * Memoized per request via React's cache() so repeated calls within one render pass
 * do not re-verify the same token multiple times.
 */
export const getCurrentUser = cache(async (): Promise<SessionPayload | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
});

type UserProfile = {
  userId: number;
  username: string;
};

/**
 * Resolves the current user's display profile (currently just `username`). The session
 * JWT intentionally carries only `userId` (see lib/session.ts — minimal payload is a
 * security best practice: no PII inside the token), so a display `username` must be
 * looked up from the database rather than read off the session itself. This is a plain
 * `user` lookup by primary key, not a board-scoped read, so it does not need a
 * `boardAccessCheck` (.cursor/rules/07-security-access-control.mdc applies to
 * board/task/tag/state/comment data, not to a user's own profile row).
 * Memoized per request via React's cache().
 */
export const getCurrentUserProfile = cache(async (): Promise<UserProfile | null> => {
  const session = await getCurrentUser();
  if (!session) {
    return null;
  }

  const rows = await db
    .select({ username: user.username })
    .from(user)
    .where(eq(user.id, session.userId))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return null;
  }

  return { userId: session.userId, username: row.username };
});

/**
 * Convenience wrapper over `getCurrentUser()` for code that needs the resolved user id
 * and should redirect (rather than branch on null) when there is no valid session.
 */
export async function requireUser(): Promise<SessionPayload> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}
