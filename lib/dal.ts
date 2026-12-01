import "server-only";

import { cache } from "react";
import { eq } from "drizzle-orm";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { user } from "@/db/schema";
import { log } from "@/lib/utils";

const SESSION_COOKIE_NAME = "session";
// Fixed 7-day session lifetime, no sliding/refresh renewal (see design.md Decision 1
// and specs/user-auth/spec.md "Session Expiration").
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

type SessionPayload = {
  userId: number;
};

/**
 * Lazily reads and encodes AUTH_SECRET, failing fast with a clear error on first use
 * if it is not configured, rather than silently producing an unverifiable/forgeable
 * session. Memoized so the env var is only read/encoded once per process.
 */
let cachedSecret: Uint8Array | null = null;
function getAuthSecret(): Uint8Array {
  if (cachedSecret) {
    return cachedSecret;
  }

  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error(
      "AUTH_SECRET environment variable is not set. Generate one with " +
        "`openssl rand -base64 32` and add it to your .env file before " +
        "registering, logging in, or verifying any session.",
    );
  }

  cachedSecret = new TextEncoder().encode(secret);
  return cachedSecret;
}

async function encryptSession(payload: SessionPayload): Promise<string> {
  // getAuthSecret() is called outside any try/catch here so a missing AUTH_SECRET
  // fails loudly instead of being swallowed as "invalid session".
  const secret = getAuthSecret();
  return new SignJWT({ userId: payload.userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

function isSessionPayload(
  payload: JWTPayload,
): payload is JWTPayload & SessionPayload {
  return typeof payload.userId === "number";
}

async function decryptSession(
  token: string | undefined,
): Promise<SessionPayload | null> {
  if (!token) {
    return null;
  }

  // getAuthSecret() is called outside the try/catch below so a missing AUTH_SECRET
  // propagates as a loud configuration error, not a quiet "unauthenticated" result.
  const secret = getAuthSecret();

  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
    });
    if (!isSessionPayload(payload)) {
      return null;
    }
    return { userId: payload.userId };
  } catch {
    // Covers: bad signature (tampered/forged), malformed token, and expired token.
    return null;
  }
}

// [ANCHOR:sessionCheck]
/**
 * CONTRACT: sessionCheck
 * PURPOSE: Resolve the currently authenticated user (if any) from a raw session token by
 *          cryptographically verifying it, and log the outcome. This is the core decision
 *          logic behind getCurrentUser(), which reads the session cookie and delegates here.
 * PRECONDITIONS: None — safe to call with `token` as `undefined`.
 * POSTCONDITIONS: Returns { userId } when `token` is a JWT whose signature is valid
 *          (signed with AUTH_SECRET) AND is not expired. Returns null for a missing,
 *          malformed, tampered/forged, or expired token.
 * INVARIANTS: This is the ONLY authoritative place in the app that decides whether a
 *          session token is valid. It performs real cryptographic verification
 *          (jose.jwtVerify), unlike proxy.ts's cookie-presence check, which is a UX
 *          optimization only and never verifies the signature.
 * SIDE_EFFECTS: Emits structured ENTRY/BRANCH/DECISION/EXIT logs via lib/utils/log.ts.
 * FORBIDDEN_CHANGES: Do not remove or bypass this check (getCurrentUser calls it)
 *          in any Server Action, page, or route that reads/writes user- or board-scoped
 *          data on the assumption that proxy.ts's optimistic cookie-presence check already
 *          verified the session — proxy.ts intentionally does not verify the signature
 *          (see design.md Decision 3). Do not widen this to accept an unsigned or
 *          differently-signed token. Never log the raw token or AUTH_SECRET — only
 *          userId and the authenticated/unauthenticated result/reason.
 */
async function verifySessionToken(
  token: string | undefined,
): Promise<SessionPayload | null> {
  log("ENTRY", "sessionCheck", {});

  if (!token) {
    log("BRANCH", "sessionCheck", { reason: "no_session_cookie" });
    log("EXIT", "sessionCheck", { result: "unauthenticated" });
    return null;
  }

  log("BRANCH", "sessionCheck", { reason: "session_cookie_present" });
  const session = await decryptSession(token);

  if (!session) {
    log("DECISION", "sessionCheck", {
      result: "unauthenticated",
      reason: "invalid_or_expired_token",
    });
    log("EXIT", "sessionCheck", { result: "unauthenticated" });
    return null;
  }

  log("DECISION", "sessionCheck", {
    userId: session.userId,
    result: "authenticated",
  });
  log("EXIT", "sessionCheck", {
    userId: session.userId,
    result: "authenticated",
  });
  return session;
}
// [/ANCHOR:sessionCheck]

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
 * anchor (verifySessionToken) — see that anchor's CONTRACT for the full behavior
 * guarantee, including why this must not be skipped on the assumption that proxy.ts
 * already verified the session.
 * Memoized per request via React's cache() so repeated calls within one render pass
 * do not re-verify the same token multiple times.
 */
export const getCurrentUser = cache(
  async (): Promise<SessionPayload | null> => {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return verifySessionToken(token);
  },
);

type UserProfile = {
  userId: number;
  username: string;
};

/**
 * Resolves the current user's display profile (currently just `username`). The session
 * JWT intentionally carries only `userId` (a minimal payload is a security best
 * practice: no PII inside the token), so a display `username` must be looked up from
 * the database rather than read off the session itself. This is a plain `user` lookup
 * by primary key, not a board-scoped read, so it does not need a `boardAccessCheck`
 * (.cursor/rules/07-security-access-control.mdc applies to board/task/tag/state/comment
 * data, not to a user's own profile row).
 * Memoized per request via React's cache().
 */
export const getCurrentUserProfile = cache(
  async (): Promise<UserProfile | null> => {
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
  },
);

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
