import { randomBytes } from "node:crypto";
import { Client } from "pg";
import type { BrowserContext, Page, TestInfo } from "@playwright/test";
import { hasPassword } from "../../lib/password";
import { testDatabaseUrl } from "./database-url";

export const BASE_URL = "http://localhost:3100";

let hashPromise: Promise<string> | null = null;

function passwordHash() {
  hashPromise ??= hasPassword("Testpass1");
  return hashPromise;
}

export function uniqueName(info: TestInfo, label: string) {
  return `${label}${info.workerIndex}${randomBytes(3).toString("hex")}`.slice(0, 20);
}

async function withDb<T>(run: (client: Client) => Promise<T>) {
  const client = new Client({ connectionString: testDatabaseUrl() });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

export async function userId(username: string) {
  return withDb(async (client) => {
    const result = await client.query<{ id: number }>(
      `SELECT id FROM "user" WHERE username = $1`,
      [username],
    );
    const id = result.rows[0]?.id;
    if (id === undefined) {
      throw new Error(`User ${username} was not found in the test database.`);
    }
    return id;
  });
}

export async function insertUser(username: string) {
  const hash = await passwordHash();
  return withDb(async (client) => {
    const result = await client.query<{ id: number }>(
      `INSERT INTO "user" (username, password) VALUES ($1, $2) RETURNING id`,
      [username, hash],
    );
    return result.rows[0].id;
  });
}

export async function insertBoard(authorId: number, title: string | null, memberIds: number[] = []) {
  return withDb(async (client) => {
    const result = await client.query<{ id: number }>(
      `INSERT INTO board (title, author) VALUES ($1, $2) RETURNING id`,
      [title, authorId],
    );
    const id = result.rows[0].id;
    for (const memberId of memberIds) {
      await client.query(`INSERT INTO board_x_user (user_id, board) VALUES ($1, $2)`, [
        memberId,
        id,
      ]);
    }
    return id;
  });
}

async function signToken(userIdValue: number, expired: boolean) {
  const { SignJWT } = await import("jose");
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is not set.");
  }
  const now = Math.floor(Date.now() / 1000);
  const token = new SignJWT({ userId: userIdValue })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(expired ? now - 8 * 24 * 60 * 60 : now)
    .setExpirationTime(expired ? now - 60 : "7d");
  return token.sign(new TextEncoder().encode(secret));
}

export async function sessionCookie(userIdValue: number, value?: string) {
  return {
    name: "session",
    value: value ?? (await signToken(userIdValue, false)),
    url: BASE_URL,
    httpOnly: true,
    secure: true,
    sameSite: "Lax" as const,
  };
}

export async function signIn(context: BrowserContext, userIdValue: number) {
  await context.addCookies([await sessionCookie(userIdValue)]);
}

export async function expiredCookie(userIdValue: number) {
  return sessionCookie(userIdValue, await signToken(userIdValue, true));
}

export function boardRow(page: Page, kind: "owned-board" | "shared-board", title: string) {
  return page.getByTestId(kind).filter({ hasText: title });
}

export async function insertState(boardId: number, title: string, value: number) {
  return withDb(async (client) => {
    const result = await client.query<{ id: number }>(
      `INSERT INTO "state" (title, value, board) VALUES ($1, $2, $3) RETURNING id`,
      [title, value, boardId],
    );
    return result.rows[0].id;
  });
}

export async function insertTask(
  boardId: number,
  stateId: number,
  authorId: number,
  title: string,
  priority: number,
) {
  return withDb(async (client) => {
    const result = await client.query<{ id: number }>(
      `INSERT INTO "task" (title, priority, board, state, author) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [title, priority, boardId, stateId, authorId],
    );
    return result.rows[0].id;
  });
}

export async function insertComment(taskId: number, authorId: number, text: string) {
  return withDb(async (client) => {
    const result = await client.query<{ id: number }>(
      `INSERT INTO "comment" (text, task, author) VALUES ($1, $2, $3) RETURNING id`,
      [text, taskId, authorId],
    );
    return result.rows[0].id;
  });
}

export async function commentCount(taskId: number) {
  return withDb(async (client) => {
    const result = await client.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM "comment" WHERE task = $1`,
      [taskId],
    );
    return result.rows[0].n;
  });
}
