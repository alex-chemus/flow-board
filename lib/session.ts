import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { log } from "@/lib/log";

/**
 * Pure session-token crypto (no cookies(), no "server-only"), so it can be exercised
 * directly by a script without a running Next.js request — see lib/dal.ts for the
 * cookie-aware wrapper that is the actual security boundary (sessionCheck anchor).
 */

export type SessionPayload = {
  userId: number;
};

/**
 * Lazily reads and encodes AUTH_SECRET, failing fast with a clear error on first use
 * if it is not configured, rather than silently producing an unverifiable/forgeable
 * session. Memoized so the env var is only read/encoded once per process.
 */
let cachedSecret: Uint8Array | null = null;
export function getAuthSecret(): Uint8Array {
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

export async function encryptSession(payload: SessionPayload): Promise<string> {
  // getAuthSecret() is called outside any try/catch here so a missing AUTH_SECRET
  // fails loudly instead of being swallowed as "invalid session".
  const secret = getAuthSecret();
  return new SignJWT({ userId: payload.userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

function isSessionPayload(payload: JWTPayload): payload is JWTPayload & SessionPayload {
  return typeof payload.userId === "number";
}

export async function decryptSession(
  token: string | undefined,
): Promise<SessionPayload | null> {
  if (!token) {
    return null;
  }

  // getAuthSecret() is called outside the try/catch below so a missing AUTH_SECRET
  // propagates as a loud configuration error, not a quiet "unauthenticated" result.
  const secret = getAuthSecret();

  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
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
 *          logic behind lib/dal.ts's getCurrentUser(), split out here (no "server-only",
 *          no cookies()) so it can be exercised directly by a verification script.
 * PRECONDITIONS: None — safe to call with `token` as `undefined`.
 * POSTCONDITIONS: Returns { userId } when `token` is a JWT whose signature is valid
 *          (signed with AUTH_SECRET) AND is not expired. Returns null for a missing,
 *          malformed, tampered/forged, or expired token.
 * INVARIANTS: This is the ONLY authoritative place in the app that decides whether a
 *          session token is valid. It performs real cryptographic verification
 *          (jose.jwtVerify), unlike proxy.ts's cookie-presence check, which is a UX
 *          optimization only and never verifies the signature.
 * SIDE_EFFECTS: Emits structured ENTRY/BRANCH/DECISION/EXIT logs via lib/log.ts.
 * FORBIDDEN_CHANGES: Do not remove or bypass this check (via lib/dal.ts's getCurrentUser)
 *          in any Server Action, page, or route that reads/writes user- or board-scoped
 *          data on the assumption that proxy.ts's optimistic cookie-presence check already
 *          verified the session — proxy.ts intentionally does not verify the signature
 *          (see design.md Decision 3). Do not widen this to accept an unsigned or
 *          differently-signed token. Never log the raw token or AUTH_SECRET — only
 *          userId and the authenticated/unauthenticated result/reason.
 */
export async function verifySessionToken(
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
  log("EXIT", "sessionCheck", { userId: session.userId, result: "authenticated" });
  return session;
}
// [/ANCHOR:sessionCheck]
