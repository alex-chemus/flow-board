"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { DELETED_USER_ID, board, board_x_user, user } from "@/db/schema";
import { requireUser } from "@/lib/dal";
import { boardAccessCheck } from "@/lib/board-access";
import { log } from "@/lib/log";

const USERNAME_MAX_LENGTH = 20;

export type BoardActionState = { error: string } | undefined;

const NOT_FOUND = "Пользователь не найден";
const NO_ACCESS = "Нет доступа";

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  );
}

async function readAuthor(boardId: number): Promise<number | null> {
  const rows = await db
    .select({ author: board.author })
    .from(board)
    .where(eq(board.id, boardId))
    .limit(1);
  return rows[0]?.author ?? null;
}

function reject(
  anchorId: string,
  userId: number,
  boardId: number,
  reason: string,
  error: string,
): BoardActionState {
  log("DECISION", anchorId, { userId, boardId, result: "rejected", reason });
  log("EXIT", anchorId, { userId, boardId, result: "rejected" });
  return { error };
}

// [ANCHOR:deleteBoard]
/**
 * CONTRACT: deleteBoard
 * PURPOSE: Let the author delete one board.
 * PRECONDITIONS: Caller is authenticated. The warning dialog has already been confirmed
 *          in the UI; this action does not repeat that prompt.
 * POSTCONDITIONS: If the caller is board.author, the board row is deleted. Foreign keys
 *          cascade shares, tags, states, tasks, and comments. Otherwise nothing is deleted.
 * INVARIANTS: A non-author cannot delete the board. Children are not deleted by hand.
 * SIDE_EFFECTS: Deletes one board row when authorized.
 * FORBIDDEN_CHANGES: Do not cascade-delete board content as a side effect of removing a
 *          share. Do not allow a member to delete.
 */
export async function deleteBoard(boardId: number): Promise<BoardActionState> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "deleteBoard", { userId, boardId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return reject("deleteBoard", userId, boardId, "no_access", NO_ACCESS);
  }

  const author = await readAuthor(boardId);
  if (author !== userId) {
    return reject("deleteBoard", userId, boardId, "not_author", NO_ACCESS);
  }

  await db
    .delete(board)
    .where(and(eq(board.id, boardId), eq(board.author, userId)));

  revalidatePath("/", "layout");
  log("DECISION", "deleteBoard", { userId, boardId, result: "deleted" });
  log("EXIT", "deleteBoard", { userId, boardId, result: "success" });
}
// [/ANCHOR:deleteBoard]

// [ANCHOR:shareBoard]
/**
 * CONTRACT: shareBoard
 * PURPOSE: Let the author add one user to board_x_user by username.
 * PRECONDITIONS: Caller is authenticated. Username is untrusted.
 * POSTCONDITIONS: Trims the username and looks it up with an exact, case-sensitive match.
 *          Inserts one board_x_user row only when the caller is the author, the account
 *          exists, its id is not DELETED_USER_ID, it is not the author, and it is not
 *          already a member. Otherwise returns a Russian error and inserts nothing.
 *          A unique-constraint race is the same already-has-access error.
 * INVARIANTS: Never inserts the author or deleted_user. Never creates a user.
 * SIDE_EFFECTS: At most one board_x_user insert.
 * FORBIDDEN_CHANGES: Do not grant access to a non-author caller.
 */
export async function shareBoard(boardId: number, rawUsername: string): Promise<BoardActionState> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "shareBoard", { userId, boardId });

  const username = rawUsername.trim();
  if (!username) {
    return reject("shareBoard", userId, boardId, "blank_username", "Введите имя пользователя");
  }

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return reject("shareBoard", userId, boardId, "no_access", NO_ACCESS);
  }

  const author = await readAuthor(boardId);
  if (author !== userId) {
    return reject("shareBoard", userId, boardId, "not_author", NO_ACCESS);
  }

  if (username.length > USERNAME_MAX_LENGTH) {
    return reject("shareBoard", userId, boardId, "unknown_user", NOT_FOUND);
  }

  const matches = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.username, username))
    .limit(1);
  const target = matches[0];

  if (!target || target.id === DELETED_USER_ID) {
    return reject("shareBoard", userId, boardId, "unknown_user", NOT_FOUND);
  }

  if (target.id === author) {
    return reject("shareBoard", userId, boardId, "is_author", "Этот пользователь уже автор доски");
  }

  const existing = await db
    .select({ userId: board_x_user.user_id })
    .from(board_x_user)
    .where(and(eq(board_x_user.user_id, target.id), eq(board_x_user.board, boardId)))
    .limit(1);

  if (existing.length > 0) {
    return reject("shareBoard", userId, boardId, "already_member", "Уже есть доступ");
  }

  try {
    await db.insert(board_x_user).values({ user_id: target.id, board: boardId });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return reject("shareBoard", userId, boardId, "already_member_race", "Уже есть доступ");
    }
    log("ERROR", "shareBoard", { userId, boardId, targetUserId: target.id, reason: "insert_failed" });
    throw error;
  }

  revalidatePath("/", "layout");
  log("DECISION", "shareBoard", {
    userId,
    boardId,
    targetUserId: target.id,
    result: "added",
  });
  log("EXIT", "shareBoard", { userId, boardId, targetUserId: target.id, result: "success" });
}
// [/ANCHOR:shareBoard]

// [ANCHOR:revokeBoardShare]
/**
 * CONTRACT: revokeBoardShare
 * PURPOSE: Let the author remove one member's access.
 * PRECONDITIONS: Caller is authenticated.
 * POSTCONDITIONS: If the caller is the author, deletes that member's board_x_user row
 *          when it exists. Does not delete the board, tasks, tags, states, comments, or
 *          other memberships. A missing membership leaves the board unchanged.
 * INVARIANTS: Only the author can revoke. Revoke never deletes board content.
 * SIDE_EFFECTS: Deletes at most one board_x_user row.
 * FORBIDDEN_CHANGES: Do not cascade-delete the board's own content when a share is removed.
 */
export async function revokeBoardShare(
  boardId: number,
  memberUserId: number,
): Promise<BoardActionState> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "revokeBoardShare", { userId, boardId, memberUserId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return reject("revokeBoardShare", userId, boardId, "no_access", NO_ACCESS);
  }

  const author = await readAuthor(boardId);
  if (author !== userId) {
    return reject("revokeBoardShare", userId, boardId, "not_author", NO_ACCESS);
  }

  await db
    .delete(board_x_user)
    .where(and(eq(board_x_user.board, boardId), eq(board_x_user.user_id, memberUserId)));

  revalidatePath("/", "layout");
  log("DECISION", "revokeBoardShare", { userId, boardId, memberUserId, result: "revoked" });
  log("EXIT", "revokeBoardShare", { userId, boardId, memberUserId, result: "success" });
}
// [/ANCHOR:revokeBoardShare]

// [ANCHOR:leaveBoard]
/**
 * CONTRACT: leaveBoard
 * PURPOSE: Let a non-author member remove their own access.
 * PRECONDITIONS: Caller is authenticated. The warning dialog has already been confirmed
 *          in the UI.
 * POSTCONDITIONS: If the caller has a board_x_user row and is not the author, that row
 *          is deleted. If the caller is the author or has no row, nothing is deleted.
 * INVARIANTS: Leave never deletes the board or another user's membership.
 * SIDE_EFFECTS: Deletes at most the caller's board_x_user row.
 * FORBIDDEN_CHANGES: Do not offer leave as a way for the author to drop the board.
 */
export async function leaveBoard(boardId: number): Promise<BoardActionState> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "leaveBoard", { userId, boardId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return reject("leaveBoard", userId, boardId, "no_access", NO_ACCESS);
  }

  const author = await readAuthor(boardId);
  if (author === userId) {
    return reject("leaveBoard", userId, boardId, "is_author", "Автор не может покинуть доску");
  }

  const removed = await db
    .delete(board_x_user)
    .where(and(eq(board_x_user.user_id, userId), eq(board_x_user.board, boardId)))
    .returning({ userId: board_x_user.user_id });

  if (removed.length === 0) {
    return reject("leaveBoard", userId, boardId, "not_a_member", NO_ACCESS);
  }

  revalidatePath("/", "layout");
  log("DECISION", "leaveBoard", { userId, boardId, result: "left" });
  log("EXIT", "leaveBoard", { userId, boardId, result: "success" });
}
// [/ANCHOR:leaveBoard]
