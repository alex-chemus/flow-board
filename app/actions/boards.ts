"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { DELETED_USER_ID, board, board_x_user, task, user } from "@/db/schema";
import { requireUser } from "@/lib/dal";
import { boardAccessCheck } from "@/lib/board-access";
import { NO_ACCESS, USER_NOT_FOUND } from "@/lib/constants/messages";
import { USERNAME_MAX_LENGTH } from "@/lib/constants/user";
import type { ActionError } from "@/lib/interfaces/action-error";

export type BoardActionState = { error: string } | undefined;

type ShareUsernameLookup =
  | { userId: number; username: string }
  | ActionError<string>;

function isUniqueViolation(error: unknown): boolean {
  return postgresCode(error) === "23505";
}

function postgresCode(error: unknown): string | undefined {
  const seen = new Set<unknown>();
  let current: unknown = error;
  while (
    typeof current === "object" &&
    current !== null &&
    !seen.has(current)
  ) {
    seen.add(current);
    if ("code" in current && typeof current.code === "string") {
      return current.code;
    }
    current = "cause" in current ? current.cause : undefined;
  }
  return undefined;
}

class MemberMissingError extends Error {
  constructor() {
    super("member_missing");
  }
}

async function readAuthor(boardId: number): Promise<number | null> {
  const rows = await db
    .select({ author: board.author })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);
  return rows[0]?.author ?? null;
}

function reject(error: string): BoardActionState {
  return { error };
}

export async function deleteBoard(boardId: number): Promise<BoardActionState> {
  const session = await requireUser();
  const userId = session.userId;

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return reject(NO_ACCESS);
  }

  const author = await readAuthor(boardId);
  if (author !== userId) {
    return reject(NO_ACCESS);
  }

  await db
    .delete(board)
    .where(and(eq(board.id, boardId), eq(board.author, userId)));

  revalidatePath("/", "layout");
}

export async function renameBoard(
  boardId: number,
  rawTitle: string,
): Promise<BoardActionState> {
  const session = await requireUser();
  const userId = session.userId;

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return reject(NO_ACCESS);
  }

  const author = await readAuthor(boardId);
  if (author !== userId) {
    return reject(NO_ACCESS);
  }

  const trimmedTitle = typeof rawTitle === "string" ? rawTitle.trim() : "";
  const storedTitle = trimmedTitle === "" ? null : trimmedTitle;

  const updated = await db
    .update(board)
    .set({ title: storedTitle })
    .where(and(eq(board.id, boardId), eq(board.author, userId)))
    .returning({ id: board.id });

  if (updated.length === 0) {
    return reject(NO_ACCESS);
  }

  revalidatePath("/", "layout");
}

export async function lookupShareUsername(
  rawUsername: string,
): Promise<ShareUsernameLookup> {
  const session = await requireUser();
  const userId = session.userId;

  function rejectLookup(reason: string, error: string): ShareUsernameLookup {
    return { error, reason };
  }

  const username = rawUsername.trim();
  if (!username) {
    return rejectLookup("blank_username", "Введите имя пользователя");
  }

  if (username.length > USERNAME_MAX_LENGTH) {
    return rejectLookup("unknown_user", USER_NOT_FOUND);
  }

  const matches = await db
    .select({ id: user.id, username: user.username })
    .from(user)
    .where(eq(user.username, username))
    .limit(1);
  const target = matches[0];

  if (!target || target.id === DELETED_USER_ID) {
    return rejectLookup("unknown_user", USER_NOT_FOUND);
  }

  if (target.id === userId) {
    return rejectLookup("is_author", "Этот пользователь уже автор доски");
  }

  return { userId: target.id, username: target.username };
}

export async function shareBoard(
  boardId: number,
  rawUsername: string,
): Promise<BoardActionState> {
  const session = await requireUser();
  const userId = session.userId;

  if (!rawUsername.trim()) {
    const resolved = await lookupShareUsername(rawUsername);
    return reject(
      "error" in resolved ? resolved.error : "Введите имя пользователя",
    );
  }

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return reject(NO_ACCESS);
  }

  const author = await readAuthor(boardId);
  if (author !== userId) {
    return reject(NO_ACCESS);
  }

  const resolved = await lookupShareUsername(rawUsername);
  if ("error" in resolved) {
    return reject(resolved.error);
  }

  const existing = await db
    .select({ userId: board_x_user.user_id })
    .from(board_x_user)
    .where(
      and(
        eq(board_x_user.user_id, resolved.userId),
        eq(board_x_user.board, boardId),
      ),
    )
    .limit(1);

  if (existing.length > 0) {
    return reject("Уже есть доступ");
  }

  try {
    await db
      .insert(board_x_user)
      .values({ user_id: resolved.userId, board: boardId });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return reject("Уже есть доступ");
    }
    throw error;
  }

  revalidatePath("/", "layout");
}

export async function createBoard(
  rawTitle: string,
  rawUsernames: string[],
): Promise<BoardActionState> {
  const session = await requireUser();
  const userId = session.userId;

  function rejectCreate(reason: string, error: string): BoardActionState {
    return { error };
  }

  const trimmedTitle = typeof rawTitle === "string" ? rawTitle.trim() : "";
  const storedTitle = trimmedTitle === "" ? null : trimmedTitle;

  if (
    !Array.isArray(rawUsernames) ||
    rawUsernames.some((name) => typeof name !== "string")
  ) {
    return rejectCreate("invalid_usernames", "Введите имя пользователя");
  }

  const members: { userId: number }[] = [];
  const seen = new Set<number>();
  for (const rawUsername of rawUsernames) {
    const resolved = await lookupShareUsername(rawUsername);
    if ("error" in resolved) {
      return rejectCreate(resolved.reason, resolved.error);
    }
    if (
      resolved.userId === userId ||
      resolved.userId === DELETED_USER_ID ||
      seen.has(resolved.userId)
    ) {
      const namesAuthor = resolved.userId === userId;
      return rejectCreate(
        namesAuthor
          ? "is_author"
          : resolved.userId === DELETED_USER_ID
            ? "unknown_user"
            : "already_member",
        namesAuthor
          ? "Этот пользователь уже автор доски"
          : resolved.userId === DELETED_USER_ID
            ? USER_NOT_FOUND
            : "Уже есть доступ",
      );
    }
    seen.add(resolved.userId);
    members.push({ userId: resolved.userId });
  }

  let boardId: number;
  try {
    boardId = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(board)
        .values({ title: storedTitle, author: userId })
        .returning({ id: board.id });
      const id = inserted[0]?.id;
      if (id === undefined) {
        throw new Error("board insert returned no id");
      }

      for (const member of members) {
        try {
          await tx
            .insert(board_x_user)
            .values({ user_id: member.userId, board: id });
        } catch (error) {
          if (postgresCode(error) === "23503") {
            throw new MemberMissingError();
          }
          throw error;
        }
      }

      return id;
    });
  } catch (error) {
    if (error instanceof MemberMissingError) {
      return rejectCreate("member_missing", USER_NOT_FOUND);
    }
    throw error;
  }

  revalidatePath("/", "layout");
  redirect(`/boards/${boardId}`);
}

export async function revokeBoardShare(
  boardId: number,
  memberUserId: number,
): Promise<BoardActionState> {
  const session = await requireUser();
  const userId = session.userId;

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return reject(NO_ACCESS);
  }

  const author = await readAuthor(boardId);
  if (author !== userId) {
    return reject(NO_ACCESS);
  }

  await db.transaction(async (tx) => {
    const removed = await tx
      .delete(board_x_user)
      .where(
        and(
          eq(board_x_user.board, boardId),
          eq(board_x_user.user_id, memberUserId),
        ),
      )
      .returning({ userId: board_x_user.user_id });
    if (removed.length === 0) {
      return;
    }
    await tx
      .update(task)
      .set({ assignee: DELETED_USER_ID })
      .where(and(eq(task.board, boardId), eq(task.assignee, memberUserId)));
  });

  revalidatePath("/", "layout");
}

export async function leaveBoard(boardId: number): Promise<BoardActionState> {
  const session = await requireUser();
  const userId = session.userId;

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return reject(NO_ACCESS);
  }

  const author = await readAuthor(boardId);
  if (author === userId) {
    return reject("Автор не может покинуть доску");
  }

  const removed = await db.transaction(async (tx) => {
    const deleted = await tx
      .delete(board_x_user)
      .where(
        and(eq(board_x_user.user_id, userId), eq(board_x_user.board, boardId)),
      )
      .returning({ userId: board_x_user.user_id });
    if (deleted.length === 0) {
      return deleted;
    }
    await tx
      .update(task)
      .set({ assignee: DELETED_USER_ID })
      .where(and(eq(task.board, boardId), eq(task.assignee, userId)));
    return deleted;
  });

  if (removed.length === 0) {
    return reject(NO_ACCESS);
  }

  revalidatePath("/", "layout");
}
