import "server-only";

import { cache } from "react";
import { eq } from "drizzle-orm";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { user } from "@/db/schema";

const SESSION_COOKIE_NAME = "session";
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

type SessionPayload = {
  userId: number;
};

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
    return null;
  }
}

async function verifySessionToken(
  token: string | undefined,
): Promise<SessionPayload | null> {

  if (!token) {
    return null;
  }

  const session = await decryptSession(token);

  if (!session) {
    return null;
  }

  return session;
}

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

export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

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

export async function requireUser(): Promise<SessionPayload> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}
