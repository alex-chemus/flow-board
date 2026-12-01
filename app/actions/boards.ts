"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { DELETED_USER_ID, board, board_x_user, task, user } from "@/db/schema";
import { requireUser } from "@/lib/dal";
import { boardAccessCheck } from "@/lib/board-access";
import { log } from "@/lib/utils";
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
  while (typeof current === "object" && current !== null && !seen.has(current)) {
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

// [ANCHOR:renameBoard]
/**
 * CONTRACT: renameBoard
 * PURPOSE: Let the author replace one board's title.
 * PRECONDITIONS: Caller is authenticated. The title is untrusted.
 * POSTCONDITIONS: Calls boardAccessCheck. When the caller is board.author, trims the title,
 *          stores null when the result is empty, otherwise stores the trimmed text, and calls
 *          revalidatePath("/", "layout"). Otherwise returns «Нет доступа» and writes nothing.
 *          Updates no column other than board.title.
 * INVARIANTS: A non-author cannot change the title. Memberships, columns, tasks, tags, and
 *          comments are not written.
 * SIDE_EFFECTS: Updates board.title on one row, or no writes.
 * FORBIDDEN_CHANGES: Do not treat a board_x_user row as permission to rename. Do not weaken
 *          boardAccessCheck.
 */
export async function renameBoard(
  boardId: number,
  rawTitle: string,
): Promise<BoardActionState> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "renameBoard", { userId, boardId });

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    log("ERROR", "renameBoard", { userId, boardId, reason: "no_access" });
    return reject("renameBoard", userId, boardId, "no_access", NO_ACCESS);
  }

  const author = await readAuthor(boardId);
  if (author !== userId) {
    log("ERROR", "renameBoard", { userId, boardId, reason: "not_author" });
    return reject("renameBoard", userId, boardId, "not_author", NO_ACCESS);
  }

  const trimmedTitle = typeof rawTitle === "string" ? rawTitle.trim() : "";
  const storedTitle = trimmedTitle === "" ? null : trimmedTitle;
  const titleStoredNull = storedTitle === null;

  const updated = await db
    .update(board)
    .set({ title: storedTitle })
    .where(and(eq(board.id, boardId), eq(board.author, userId)))
    .returning({ id: board.id });

  if (updated.length === 0) {
    log("ERROR", "renameBoard", { userId, boardId, reason: "not_updated", titleStoredNull });
    return reject("renameBoard", userId, boardId, "not_updated", NO_ACCESS);
  }

  revalidatePath("/", "layout");
  log("DECISION", "renameBoard", { userId, boardId, titleStoredNull, result: "renamed" });
  log("EXIT", "renameBoard", { userId, boardId, titleStoredNull, result: "success" });
}
// [/ANCHOR:renameBoard]

// [ANCHOR:lookupShareUsername]
/**
 * CONTRACT: lookupShareUsername
 * PURPOSE: Decide whether a username may be added as a member, without writing.
 * PRECONDITIONS: Caller is authenticated. Username is untrusted. No board id is required.
 * POSTCONDITIONS: Trims the username. Returns { userId, username } when the account exists,
 *          its id is not DELETED_USER_ID, and it is not the caller. Otherwise returns the
 *          same errors as shareBoard for blank, too long, unknown, deleted, and author,
 *          and writes nothing.
 * INVARIANTS: Never creates a user or a membership. Never treats deleted_user as eligible.
 * SIDE_EFFECTS: None.
 * FORBIDDEN_CHANGES: Do not insert board_x_user from this lookup. Do not grant access to a board.
 */
export async function lookupShareUsername(rawUsername: string): Promise<ShareUsernameLookup> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "lookupShareUsername", { userId });

  function rejectLookup(reason: string, error: string): ShareUsernameLookup {
    log("DECISION", "lookupShareUsername", { userId, result: "rejected", reason });
    log("ERROR", "lookupShareUsername", { userId, reason });
    log("EXIT", "lookupShareUsername", { userId, result: "rejected" });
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

  log("DECISION", "lookupShareUsername", {
    userId,
    targetUserId: target.id,
    result: "eligible",
  });
  log("EXIT", "lookupShareUsername", { userId, targetUserId: target.id, result: "success" });
  return { userId: target.id, username: target.username };
}
// [/ANCHOR:lookupShareUsername]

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

  if (!rawUsername.trim()) {
    const resolved = await lookupShareUsername(rawUsername);
    return reject(
      "shareBoard",
      userId,
      boardId,
      "error" in resolved ? resolved.reason : "blank_username",
      "error" in resolved ? resolved.error : "Введите имя пользователя",
    );
  }

  const allowed = await boardAccessCheck(userId, boardId);
  if (!allowed) {
    return reject("shareBoard", userId, boardId, "no_access", NO_ACCESS);
  }

  const author = await readAuthor(boardId);
  if (author !== userId) {
    return reject("shareBoard", userId, boardId, "not_author", NO_ACCESS);
  }

  const resolved = await lookupShareUsername(rawUsername);
  if ("error" in resolved) {
    return reject("shareBoard", userId, boardId, resolved.reason, resolved.error);
  }

  const existing = await db
    .select({ userId: board_x_user.user_id })
    .from(board_x_user)
    .where(and(eq(board_x_user.user_id, resolved.userId), eq(board_x_user.board, boardId)))
    .limit(1);

  if (existing.length > 0) {
    return reject("shareBoard", userId, boardId, "already_member", "Уже есть доступ");
  }

  try {
    await db.insert(board_x_user).values({ user_id: resolved.userId, board: boardId });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return reject("shareBoard", userId, boardId, "already_member_race", "Уже есть доступ");
    }
    log("ERROR", "shareBoard", { userId, boardId, targetUserId: resolved.userId, reason: "insert_failed" });
    throw error;
  }

  revalidatePath("/", "layout");
  log("DECISION", "shareBoard", {
    userId,
    boardId,
    targetUserId: resolved.userId,
    result: "added",
  });
  log("EXIT", "shareBoard", { userId, boardId, targetUserId: resolved.userId, result: "success" });
}
// [/ANCHOR:shareBoard]

// [ANCHOR:createBoard]
/**
 * CONTRACT: createBoard
 * PURPOSE: Let the caller create one board they author, plus memberships for the usernames staged in the dialog.
 * PRECONDITIONS: Caller is authenticated. Title and usernames are untrusted.
 * POSTCONDITIONS: Trims the title and stores null when it is empty. Resolves every username with
 *          lookupShareUsername before any insert. Rejects a duplicate in the list with «Уже есть доступ».
 *          When every username is eligible, inserts one board with author set to the caller and one
 *          board_x_user row per resolved user, in one db.transaction. The author gets no membership row.
 *          When any username fails, returns that error and leaves no new row. Success calls
 *          revalidatePath("/", "layout") and redirects to /boards/{id}.
 * INVARIANTS: Never inserts the author or deleted_user as a member. Never creates a user, column,
 *          task, tag, or comment. A rejected username does not leave a board behind.
 * SIDE_EFFECTS: One board insert and zero or more board_x_user inserts, or no writes.
 * FORBIDDEN_CHANGES: Do not insert the board before every username has resolved. Do not weaken
 *          boardAccessCheck so that any authenticated user may write an existing board.
 */
export async function createBoard(
  rawTitle: string,
  rawUsernames: string[],
): Promise<BoardActionState> {
  const session = await requireUser();
  const userId = session.userId;
  log("ENTRY", "createBoard", { userId });

  function rejectCreate(reason: string, error: string): BoardActionState {
    log("DECISION", "createBoard", { userId, result: "rejected", reason });
    log("EXIT", "createBoard", { userId, result: "rejected" });
    return { error };
  }

  const trimmedTitle = typeof rawTitle === "string" ? rawTitle.trim() : "";
  const storedTitle = trimmedTitle === "" ? null : trimmedTitle;

  if (!Array.isArray(rawUsernames) || rawUsernames.some((name) => typeof name !== "string")) {
    return rejectCreate("invalid_usernames", "Введите имя пользователя");
  }

  const members: { userId: number }[] = [];
  const seen = new Set<number>();
  for (const rawUsername of rawUsernames) {
    const resolved = await lookupShareUsername(rawUsername);
    if ("error" in resolved) {
      return rejectCreate(resolved.reason, resolved.error);
    }
    if (resolved.userId === userId || resolved.userId === DELETED_USER_ID || seen.has(resolved.userId)) {
      const namesAuthor = resolved.userId === userId;
      return rejectCreate(
        namesAuthor ? "is_author" : resolved.userId === DELETED_USER_ID ? "unknown_user" : "already_member",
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
          await tx.insert(board_x_user).values({ user_id: member.userId, board: id });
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
      log("ERROR", "createBoard", { userId, reason: "member_missing" });
      return rejectCreate("member_missing", USER_NOT_FOUND);
    }
    log("ERROR", "createBoard", { userId, reason: "insert_failed" });
    throw error;
  }

  revalidatePath("/", "layout");
  log("DECISION", "createBoard", {
    userId,
    boardId,
    memberCount: members.length,
    result: "created",
  });
  log("EXIT", "createBoard", {
    userId,
    boardId,
    memberCount: members.length,
    result: "success",
  });
  redirect(`/boards/${boardId}`);
}
// [/ANCHOR:createBoard]

// [ANCHOR:revokeBoardShare]
/**
 * CONTRACT: revokeBoardShare
 * PURPOSE: Let the author remove one member's access.
 * PRECONDITIONS: Caller is authenticated.
 * POSTCONDITIONS: If the caller is the author, deletes that member's board_x_user row
 *          when it exists. Does not delete the board, tasks, tags, states, comments, or
 *          other memberships. When a membership row is actually deleted, the same
 *          transaction sets task.assignee to DELETED_USER_ID for tasks on that board whose
 *          assignee is that user. A missing membership leaves the board unchanged and
 *          writes no assignee change.
 * INVARIANTS: Only the author can revoke. Revoke never deletes board content. Tasks,
 *          columns, and comments are not deleted. Other users' assignments are not changed.
 * SIDE_EFFECTS: Deletes at most one board_x_user row and, when that row is deleted, sets
 *          matching task assignees to DELETED_USER_ID, or no writes.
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

  await db.transaction(async (tx) => {
    const removed = await tx
      .delete(board_x_user)
      .where(and(eq(board_x_user.board, boardId), eq(board_x_user.user_id, memberUserId)))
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
 *          is deleted. When that row is deleted, the same transaction sets task.assignee
 *          to DELETED_USER_ID for tasks on that board whose assignee is the caller. If the
 *          caller is the author or has no row, nothing is deleted and no assignee changes.
 * INVARIANTS: Leave never deletes the board or another user's membership. Tasks, columns,
 *          and comments are not deleted. Other users' assignments are not changed.
 * SIDE_EFFECTS: Deletes at most the caller's board_x_user row and, when that row is
 *          deleted, sets matching task assignees to DELETED_USER_ID, or no writes.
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

  const removed = await db.transaction(async (tx) => {
    const deleted = await tx
      .delete(board_x_user)
      .where(and(eq(board_x_user.user_id, userId), eq(board_x_user.board, boardId)))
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
    return reject("leaveBoard", userId, boardId, "not_a_member", NO_ACCESS);
  }

  revalidatePath("/", "layout");
  log("DECISION", "leaveBoard", { userId, boardId, result: "left" });
  log("EXIT", "leaveBoard", { userId, boardId, result: "success" });
}
// [/ANCHOR:leaveBoard]
